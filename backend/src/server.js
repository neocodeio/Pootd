const crypto = require('node:crypto')
const cors = require('cors')
const express = require('express')
const config = require('./config')
const { checkPendingPassword, repointPendingUser } = require('./accounts')
const { AppError } = require('./errors')
const {
  checkMailProvider,
  sendOtpEmail,
  sendPasswordResetEmail,
  sendWelcomeEmail,
} = require('./email')
const { startMessageEmailWorker } = require('./message-emails')
const { findUserIdByEmail, issueOtp, verifyOtp } = require('./otp')
const { trustProxyHops } = require('./proxy')
const { createRateLimiter } = require('./rate-limit')
const { supabase } = require('./supabase')
const { signEmailChangeToken, verifyEmailChangeToken } = require('./tokens')
const {
  normalizeEmail,
  validateEmail,
  validateOtpCode,
  validateSignup,
} = require('./validation')

const app = express()

app.disable('x-powered-by')
// `config.trustProxy` is on by default on Railway (or when TRUST_PROXY=true).
if (config.trustProxy) app.set('trust proxy', trustProxyHops)

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || config.appOrigins.includes(origin)) {
        callback(null, true)
        return
      }
      callback(new Error('Not allowed by CORS'))
    },
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 86_400,
  }),
)
app.use(express.json({ limit: '16kb' }))

app.get('/health', (_req, res) => {
  // `mail` is the configured transport, never a secret: it lets a deploy be
  // verified from outside ("did the Resend key/bin take effect?").
  res.json({ ok: true, mail: config.mailProvider, messageEmails: config.messageEmails })
})

/**
 * Operator-only mail self-check. Guarded by OTP_SECRET (a server-only secret),
 * it asks the configured provider whether it would accept mail and reports the
 * verdict — no message is sent and the API key is never echoed back.
 */
app.get('/api/mail/health', async (req, res) => {
  const header = req.headers.authorization ?? ''
  const match = /^Bearer\s+(.+)$/i.exec(header)
  const token = match ? match[1].trim() : ''
  const expected = config.otpSecret

  const valid =
    token.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(token), Buffer.from(expected))

  if (!valid) {
    res.status(401).json({
      error: { code: 'UNAUTHORIZED', message: 'مطلوب رمز الخدمة.' },
    })
    return
  }

  res.json(await checkMailProvider())
})

app.use(
  '/api/auth',
  createRateLimiter({
    windowMs: 10 * 60 * 1000,
    max: 30,
    message: 'محاولات كثيرة. انتظر ثم حاول مرة ثانية.',
  }),
)

async function deleteUserQuietly(userId) {
  try {
    const { error } = await supabase.auth.admin.deleteUser(userId)
    if (error) console.error('[pootd-otp] Failed to delete user:', error.message)
  } catch (error) {
    console.error('[pootd-otp] Failed to delete user:', error)
  }
}

async function deleteOtpQuietly(otpId) {
  if (!otpId) return
  try {
    const { error } = await supabase.from('email_otps').delete().eq('id', otpId)
    if (error) console.error('[pootd-otp] Failed to delete OTP:', error.message)
  } catch (error) {
    console.error('[pootd-otp] Failed to delete OTP:', error)
  }
}

async function deleteOtpsForUserQuietly(userId) {
  if (!userId) return
  try {
    const { error } = await supabase.from('email_otps').delete().eq('user_id', userId)
    if (error) console.error('[pootd-otp] Failed to clear OTPs:', error.message)
  } catch (error) {
    console.error('[pootd-otp] Failed to clear OTPs:', error)
  }
}

/**
 * The origin to put in email links. The browser's `Origin` is already validated
 * by the CORS middleware (a disallowed origin never reaches a route), so it is
 * the most precise value: localhost in development, the real domain in
 * production. Requests without an origin (curl, server-to-server) fall back to
 * the configured canonical one.
 */
function emailOrigin(req) {
  const origin = req.headers.origin
  if (typeof origin === 'string' && config.appOrigins.includes(origin)) {
    return origin.replace(/\/+$/, '')
  }
  return config.appOrigin
}

/**
 * The welcome mail is a nicety: it runs after the response is sent and never
 * fails the verification, so a mail outage cannot lock a member out.
 */
async function sendWelcomeQuietly({ userId, email, origin }) {
  try {
    const { data } = await supabase
      .from('profiles')
      .select('display_name, username')
      .eq('id', userId)
      .maybeSingle()

    await sendWelcomeEmail({
      to: email,
      displayName: data?.display_name ?? '',
      username: data?.username ?? '',
      url: `${origin}/`,
    })
  } catch (error) {
    console.error('[pootd-mail] Welcome email failed:', error)
  }
}

app.post('/api/auth/signup', async (req, res) => {
  const input = validateSignup(req.body)

  const { data: existingProfile, error: usernameError } = await supabase
    .from('profiles')
    .select('id')
    .eq('username', input.username)
    .maybeSingle()

  if (usernameError) {
    throw new AppError('SERVER_ERROR', 'تعذر التحقق من اسم المستخدم.', 500)
  }

  if (existingProfile) {
    throw new AppError('USERNAME_TAKEN', 'اسم المستخدم محجوز.', 409)
  }

  const { data: created, error: createError } = await supabase.auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: false,
    user_metadata: {
      username: input.username,
      display_name: input.displayName,
    },
  })

  if (createError) {
    const message = createError.message.toLowerCase()
    if (
      message.includes('already') ||
      message.includes('registered') ||
      message.includes('exists')
    ) {
      throw new AppError(
        'EMAIL_TAKEN',
        'يوجد حساب بهذا البريد الإلكتروني. جرّب تسجيل الدخول أو اطلب رمز تحقق.',
        409,
      )
    }
    if (message.includes('password')) {
      throw new AppError('WEAK_PASSWORD', 'كلمة المرور ضعيفة. استخدم 8 أحرف على الأقل.', 400)
    }
    throw new AppError('SERVER_ERROR', 'تعذر إنشاء الحساب.', 500)
  }

  const user = created.user
  if (!user) {
    throw new AppError('SERVER_ERROR', 'تعذر إنشاء الحساب.', 500)
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('username')
    .eq('id', user.id)
    .maybeSingle()

  if (profileError) {
    await deleteUserQuietly(user.id)
    throw new AppError('SERVER_ERROR', 'تعذر تجهيز الملف الشخصي.', 500)
  }

  if (!profile || profile.username !== input.username) {
    await deleteUserQuietly(user.id)
    throw new AppError('USERNAME_TAKEN', 'اسم المستخدم محجوز.', 409)
  }

  let otp = null

  try {
    otp = await issueOtp({ userId: user.id, email: input.email })
    await sendOtpEmail({ to: input.email, code: otp.code })

    res.status(201).json({
      userId: user.id,
      email: input.email,
      // Proof for the verify screen: lets a mistyped address be corrected
      // without exposing the (public) user id.
      emailChangeToken: signEmailChangeToken({ userId: user.id, email: input.email }),
      resendAfterSeconds: otp.resendAfterSeconds,
    })
  } catch (error) {
    // The code never reached the member: drop it so retrying immediately is
    // not blocked by the resend cooldown, then roll the account back.
    await deleteOtpQuietly(otp?.id)
    await deleteUserQuietly(user.id)
    if (error instanceof AppError) throw error
    console.error('[pootd-otp] Signup email failed:', error)
    throw new AppError('EMAIL_SEND_FAILED', 'تعذر إرسال رمز التحقق. حاول مرة ثانية.', 502)
  }
})

app.post('/api/auth/otp/resend', async (req, res) => {
  const email = validateEmail(req.body?.email)
  const userId = await findUserIdByEmail(email)

  if (!userId) {
    res.json({ ok: true, resendAfterSeconds: config.otpResendSeconds })
    return
  }

  const { data: userData, error: userError } = await supabase.auth.admin.getUserById(userId)
  if (userError) {
    throw new AppError('SERVER_ERROR', 'تعذر قراءة الحساب.', 500)
  }

  if (!userData.user || userData.user.email_confirmed_at) {
    res.json({ ok: true, resendAfterSeconds: config.otpResendSeconds })
    return
  }

  let otp = null

  try {
    otp = await issueOtp({ userId, email })
    await sendOtpEmail({ to: email, code: otp.code })
    res.json({ ok: true, resendAfterSeconds: otp.resendAfterSeconds })
  } catch (error) {
    if (!(error instanceof AppError)) {
      await deleteOtpQuietly(otp?.id)
      console.error('[pootd-otp] Resend email failed:', error)
      throw new AppError('EMAIL_SEND_FAILED', 'تعذر إرسال رمز التحقق. حاول مرة ثانية.', 502)
    }
    throw error
  }
})

app.post('/api/auth/otp/verify', async (req, res) => {
  const email = validateEmail(req.body?.email)
  const code = validateOtpCode(req.body?.code)
  const result = await verifyOtp({ email, code })
  res.json({ ok: true, userId: result.userId })
  void sendWelcomeQuietly({
    userId: result.userId,
    email,
    origin: emailOrigin(req),
  })
})

/**
 * Corrects the address of a pending (never confirmed) signup and sends a fresh
 * code. Without this a mistyped or bouncing address is a dead end: the account
 * is unconfirmed so it cannot sign in, and the username is taken so it cannot
 * be signed up again.
 *
 * Callers prove ownership in one of two ways:
 * - `token` — the signed token returned by signup (the normal in-page flow);
 * - `currentEmail` + `password` — for a reloaded page, where the token is gone.
 *   The password is only accepted while the account is still unconfirmed.
 */
app.post(
  '/api/auth/email/change',
  createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: 'محاولات كثيرة. انتظر ثم حاول مرة ثانية.',
  }),
  async (req, res) => {
    const nextEmail = validateEmail(req.body?.email)
    const token = typeof req.body?.token === 'string' ? req.body.token : ''
    const claim = token ? verifyEmailChangeToken(token) : null
    const typedEmail =
      typeof req.body?.currentEmail === 'string' ? req.body.currentEmail : ''
    const password = typeof req.body?.password === 'string' ? req.body.password : ''

    if (!claim && !(typedEmail && password)) {
      throw new AppError(
        'INVALID_TOKEN',
        'انتهت صلاحية تعديل البريد. ابدأ التسجيل من جديد.',
        400,
      )
    }

    let userId = ''

    if (claim) {
      userId = claim.userId
    } else {
      if (password.length > 128) {
        throw new AppError('INVALID_CREDENTIALS', 'البريد أو كلمة المرور غير صحيحة.', 400)
      }

      const lookupEmail = validateEmail(typedEmail)
      const foundId = await findUserIdByEmail(lookupEmail)

      // Unknown address: answer exactly like a wrong password so this route
      // cannot be used to discover which emails are mid-signup.
      if (!foundId) {
        throw new AppError('INVALID_CREDENTIALS', 'البريد أو كلمة المرور غير صحيحة.', 400)
      }

      const verdict = await checkPendingPassword({
        email: lookupEmail,
        password,
      })

      if (verdict === 'invalid') {
        throw new AppError('INVALID_CREDENTIALS', 'البريد أو كلمة المرور غير صحيحة.', 400)
      }

      if (verdict === 'confirmed') {
        throw new AppError(
          'ALREADY_CONFIRMED',
          'هذا البريد مؤكّد بالفعل. سجّل الدخول وغيّره من الإعدادات.',
          409,
        )
      }

      userId = foundId
    }

    const { data: userData, error: userError } =
      await supabase.auth.admin.getUserById(userId)

    if (userError) {
      throw new AppError('SERVER_ERROR', 'تعذر قراءة الحساب.', 500)
    }

    const user = userData?.user

    // The token names the address it was issued for, so a token cannot be
    // replayed against the account after somebody corrected it already.
    if (
      !user ||
      !user.email ||
      (claim && normalizeEmail(user.email) !== claim.email) ||
      (!claim && normalizeEmail(user.email) !== validateEmail(typedEmail))
    ) {
      throw new AppError(
        'INVALID_TOKEN',
        'انتهت صلاحية تعديل البريد. ابدأ التسجيل من جديد.',
        400,
      )
    }

    if (user.email_confirmed_at) {
      throw new AppError(
        'ALREADY_CONFIRMED',
        'هذا البريد مؤكّد بالفعل. سجّل الدخول وغيّره من الإعدادات.',
        409,
      )
    }

    const previousEmail = normalizeEmail(user.email)

    if (nextEmail !== previousEmail) {
      const otherId = await findUserIdByEmail(nextEmail)

      if (otherId && otherId !== user.id) {
        throw new AppError(
          'EMAIL_TAKEN',
          'يوجد حساب بهذا البريد الإلكتروني. جرّب تسجيل الدخول أو اطلب رمز تحقق.',
          409,
        )
      }

      await repointPendingUser({ userId: user.id, email: nextEmail })
    }

    // Codes are addressed to an email, so the old ones could never confirm the
    // new address — remove them anyway so nothing stale is left behind.
    await deleteOtpsForUserQuietly(user.id)

    let otp = null

    try {
      otp = await issueOtp({ userId: user.id, email: nextEmail })
      await sendOtpEmail({ to: nextEmail, code: otp.code })
    } catch (error) {
      await deleteOtpQuietly(otp?.id)

      // Nothing was delivered, so put the account back where it was: the caller
      // keeps a working token and can try another address. Leaves no half-done
      // state behind.
      if (nextEmail !== previousEmail) {
        try {
          await repointPendingUser({ userId: user.id, email: previousEmail })
        } catch (revertError) {
          console.error('[pootd-otp] Could not restore the previous email:', revertError)
        }
      }

      if (error instanceof AppError) throw error

      console.error('[pootd-otp] Corrected-email OTP failed:', error)
      throw new AppError(
        'EMAIL_SEND_FAILED',
        'تعذر إرسال الرمز إلى البريد الجديد. تأكد من العنوان وحاول مرة ثانية.',
        502,
      )
    }

    res.json({
      ok: true,
      email: nextEmail,
      emailChangeToken: signEmailChangeToken({ userId: user.id, email: nextEmail }),
      resendAfterSeconds: otp.resendAfterSeconds,
    })
  },
)

app.post(
  '/api/auth/password/reset',
  createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 5,
    message: 'طلبت روابط كثيرة. انتظر ثم حاول مرة ثانية.',
  }),
  async (req, res) => {
    const email = validateEmail(req.body?.email)
    const userId = await findUserIdByEmail(email)

    // Unknown address: answer exactly like a real send so this endpoint cannot
    // be used to discover which emails have an account.
    if (!userId) {
      res.json({ ok: true })
      return
    }

    const { data: userData, error: userError } =
      await supabase.auth.admin.getUserById(userId)

    if (userError) {
      throw new AppError('SERVER_ERROR', 'تعذر قراءة الحساب.', 500)
    }

    // An account that never confirmed its email cannot sign in, so there is no
    // password to reset; the signup OTP is still waiting for them.
    if (!userData.user?.email_confirmed_at) {
      res.json({ ok: true })
      return
    }

    const { data: linkData, error: linkError } =
      await supabase.auth.admin.generateLink({
        type: 'recovery',
        email,
        options: { redirectTo: `${emailOrigin(req)}/reset/password` },
      })

    const link = linkData?.properties?.action_link

    if (linkError || !link) {
      console.error('[pootd-mail] Recovery link failed:', linkError)
      throw new AppError('SERVER_ERROR', 'تعذر تجهيز رابط الاستعادة.', 500)
    }

    try {
      await sendPasswordResetEmail({ to: email, url: link })
    } catch (sendError) {
      console.error('[pootd-mail] Password reset email failed:', sendError)
      throw new AppError(
        'EMAIL_SEND_FAILED',
        'تعذر إرسال رابط الاستعادة. حاول مرة ثانية.',
        502,
      )
    }

    res.json({ ok: true })
  },
)

app.delete(
  '/api/account',
  createRateLimiter({
    windowMs: 60 * 60 * 1000,
    max: 5,
    message: 'محاولات كثيرة. انتظر ثم حاول مرة ثانية.',
  }),
  async (req, res) => {
    const header = req.headers.authorization || ''
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : ''

    if (!token) {
      throw new AppError('UNAUTHORIZED', 'سجّل دخولك أولًا.', 401)
    }

    const { data, error } = await supabase.auth.getUser(token)

    if (error || !data.user) {
      throw new AppError('UNAUTHORIZED', 'الجلسة غير صالحة. سجّل دخولك من جديد.', 401)
    }

    const { error: deleteError } = await supabase.auth.admin.deleteUser(data.user.id)

    if (deleteError) {
      console.error('[pootd-otp] Failed to delete account:', deleteError.message)
      throw new AppError('SERVER_ERROR', 'تعذر حذف الحساب. حاول مرة ثانية.', 500)
    }

    res.json({ ok: true })
  },
)

app.use('/api', (_req, res) => {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'المسار غير موجود.',
    },
  })
})

app.use((error, _req, res, next) => {
  if (res.headersSent) {
    next(error)
    return
  }

  if (error instanceof AppError) {
    if (error.status >= 500) console.error('[pootd-otp]', error)
    res.status(error.status).json({
      error: {
        code: error.code,
        message: error.message,
        ...error.details,
      },
    })
    return
  }

  if (error?.type === 'entity.parse.failed') {
    res.status(400).json({
      error: {
        code: 'INVALID_JSON',
        message: 'صيغة الطلب غير صحيحة.',
      },
    })
    return
  }

  if (error?.message === 'Not allowed by CORS') {
    res.status(403).json({
      error: {
        code: 'CORS_NOT_ALLOWED',
        message: 'المصدر غير مسموح.',
      },
    })
    return
  }

  console.error('[pootd-otp] Unhandled error:', error)
  res.status(500).json({
    error: {
      code: 'SERVER_ERROR',
      message: 'حدث خطأ غير متوقع. حاول مرة ثانية.',
    },
  })
})

/**
 * Prints the provider verdict once per boot so a misconfigured key, From
 * address or domain shows up in the deploy log immediately instead of being
 * discovered by the first member who tries to sign up.
 */
async function logMailStatus() {
  if (config.mailProvider === 'console' && !config.isProduction) return

  const status = await checkMailProvider()
  const summary = `provider=${status.provider} from=${status.from ?? '(unset)'} ok=${status.ok}${
    status.domainStatus && status.domainStatus !== 'n/a'
      ? ` domain=${status.domainStatus}`
      : ''
  }${status.detail ? ` detail=${status.detail}` : ''}`

  if (status.ok) {
    console.log(`[pootd-mail] ready: ${summary}`)
  } else {
    console.error(`[pootd-mail] NOT READY: ${summary}`)
  }
}

if (require.main === module) {
  // Bind every interface: container platforms (Railway included) route to the
  // service over the private network, so an IPv6-only/localhost listener is
  // not reachable from the edge.
  app.listen(config.port, '0.0.0.0', () => {
    console.log(
      `[pootd-otp] Listening on http://0.0.0.0:${config.port} (mail: ${config.mailProvider}, trust proxy: ${config.trustProxy})`,
    )
    void logMailStatus()
    // Message emails are drained from the database queue, so this runs in the
    // long-lived process only (never in a test that imports the app).
    if (config.messageEmails) startMessageEmailWorker()
  })
}

module.exports = app
