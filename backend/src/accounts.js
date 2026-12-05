const config = require('./config')
const { AppError } = require('./errors')
const { supabase } = require('./supabase')

/**
 * Proves a caller owns a *pending* (never confirmed) signup.
 *
 * The verify screen needs this when the address was typed wrong and the
 * short-lived signup token is gone (page reloaded, opened on another device).
 * Supabase answers `email_not_confirmed` only for a correct password, and
 * `invalid_credentials` otherwise, so that difference is a usable proof — and
 * since the answer is never a session, no login state leaks into this service.
 *
 * Goes through the REST endpoint directly instead of the auth client on
 * purpose: a successful password grant would attach a user session to the
 * shared service-role client and every later admin call would run as that user.
 */
async function checkPendingPassword({ email, password }) {
  let response

  try {
    response = await fetch(
      `${config.supabaseUrl}/auth/v1/token?grant_type=password`,
      {
        method: 'POST',
        headers: {
          apikey: config.supabaseServiceRoleKey,
          Authorization: `Bearer ${config.supabaseServiceRoleKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
        signal: AbortSignal.timeout(10_000),
      },
    )
  } catch (error) {
    console.error('[pootd-otp] Password check failed:', error)
    throw new AppError('SERVER_ERROR', 'تعذر التحقق من كلمة المرور.', 500)
  }

  const payload = await response.json().catch(() => null)
  const code = String(payload?.error_code ?? payload?.code ?? '')
  const message = String(payload?.msg ?? payload?.error_description ?? '')

  // A 200 means the password was right *and* the account is confirmed: not a
  // pending signup, so its owner should change the address from settings.
  if (response.ok) return 'confirmed'

  if (code === 'email_not_confirmed' || /not confirmed/i.test(message)) {
    return 'pending'
  }

  if (code === 'invalid_credentials' || /invalid login credentials/i.test(message)) {
    return 'invalid'
  }

  console.error(
    `[pootd-otp] Unexpected password check answer: ${response.status} ${code} ${message}`,
  )
  throw new AppError('SERVER_ERROR', 'تعذر التحقق من كلمة المرور.', 500)
}

/**
 * Points a pending account at a corrected address. Supabase keeps it
 * unconfirmed, so the member still has to enter the new code.
 */
async function repointPendingUser({ userId, email }) {
  const { data, error } = await supabase.auth.admin.updateUserById(userId, { email })

  if (error) {
    const message = error.message.toLowerCase()
    if (
      message.includes('already') ||
      message.includes('registered') ||
      message.includes('exists') ||
      message.includes('duplicate')
    ) {
      throw new AppError(
        'EMAIL_TAKEN',
        'يوجد حساب بهذا البريد الإلكتروني. جرّب تسجيل الدخول أو اطلب رمز تحقق.',
        409,
      )
    }
    console.error('[pootd-otp] Email update failed:', error)
    throw new AppError('SERVER_ERROR', 'تعذر تحديث البريد الإلكتروني.', 500)
  }

  return data?.user ?? null
}

module.exports = { checkPendingPassword, repointPendingUser }
