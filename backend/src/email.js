const crypto = require('node:crypto')
const config = require('./config')
const {
  messageEmail,
  otpEmail,
  passwordResetEmail,
  welcomeEmail,
} = require('./email-templates')

const RESEND_ENDPOINT = 'https://api.resend.com/emails'
const RESEND_DOMAINS_ENDPOINT = 'https://api.resend.com/domains'
const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504])
const MAX_ATTEMPTS = 2
const RETRY_DELAY_MS = 700

let nodemailer = null
let smtpTransport = null

function getSmtpTransport() {
  if (smtpTransport) return smtpTransport
  if (!nodemailer) nodemailer = require('nodemailer')
  smtpTransport = nodemailer.createTransport({
    host: config.smtpHost,
    port: config.smtpPort,
    secure: config.smtpSecure,
    auth: config.smtpUser
      ? { user: config.smtpUser, pass: config.smtpPass }
      : undefined,
  })
  return smtpTransport
}

function sleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

function parseJson(raw) {
  if (!raw) return null
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function describe(error) {
  return error instanceof Error ? error.message : String(error)
}

/**
 * POST one message to Resend. A 429 or any 5xx (and a network/timeout failure)
 * is retried once with the same `Idempotency-Key`, so a retry can never send a
 * second copy; a 4xx validation error is never retried because it means the
 * key, the from address or the domain is wrong.
 */
async function sendWithResend({ to, subject, text, html, kind, idempotencyKey }) {
  if (!config.emailFrom) {
    throw new Error('EMAIL_FROM is required to send with Resend.')
  }

  let lastError = null

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    let response = null

    try {
      response = await fetch(RESEND_ENDPOINT, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.resendApiKey}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
          'User-Agent': 'pootd-mail/1.0',
        },
        body: JSON.stringify({
          from: config.emailFrom,
          to: [to],
          subject,
          html,
          text,
          ...(config.emailReplyTo ? { reply_to: config.emailReplyTo } : {}),
          tags: [{ name: 'kind', value: kind }],
        }),
        signal: AbortSignal.timeout(config.emailTimeoutMs),
      })
    } catch (error) {
      lastError = new Error(`Resend request failed: ${describe(error)}`)
      if (attempt < MAX_ATTEMPTS) {
        await sleep(RETRY_DELAY_MS * attempt)
        continue
      }
      throw lastError
    }

    const raw = await response.text().catch(() => '')
    const payload = parseJson(raw)

    if (response.ok) {
      const id = typeof payload?.id === 'string' ? payload.id : null
      console.log(
        `[pootd-mail] sent ${kind} to ${to}${id ? ` (${id})` : ''}`,
      )
      return id
    }

    const detail = payload?.message || payload?.error || raw.slice(0, 300)
    const hint =
      response.status === 401
        ? ' — RESEND_API_KEY was rejected by Resend; copy a key from resend.com/api-keys.'
        : response.status === 403
          ? ' — check that EMAIL_FROM is on a domain verified in Resend.'
          : response.status === 422
            ? ' — check the EMAIL_FROM value and the recipient address.'
            : ''
    lastError = new Error(
      `Resend rejected ${kind} with ${response.status}${detail ? `: ${detail}` : ''}${hint}`,
    )

    if (!RETRYABLE_STATUS.has(response.status) || attempt === MAX_ATTEMPTS) {
      throw lastError
    }

    await sleep(RETRY_DELAY_MS * attempt)
  }

  throw lastError ?? new Error('Resend request failed.')
}

async function sendWithSmtp({ to, subject, text, html, kind }) {
  if (!config.emailFrom) {
    throw new Error('EMAIL_FROM (or SMTP_USER) is required to send with SMTP.')
  }

  await getSmtpTransport().sendMail({
    from: config.emailFrom,
    to,
    subject,
    text,
    html,
  })

  console.log(`[pootd-mail] sent ${kind} to ${to} (smtp)`)
}

/**
 * Hands one rendered message to the configured provider. In development with no
 * provider the payload is printed to the console so the flow still works.
 */
async function deliver({ to, message, kind, developmentHint, idempotencyKey }) {
  // A deterministic key is what keeps a retried batch from arriving twice
  // (message emails pass the newest message id); everything else is one-shot.
  const key = idempotencyKey || crypto.randomUUID()

  if (config.resendApiKey) {
    await sendWithResend({ to, ...message, kind, idempotencyKey: key })
    return
  }

  if (config.smtpHost) {
    await sendWithSmtp({ to, ...message, kind })
    return
  }

  if (config.isProduction) {
    throw new Error('No email provider configured.')
  }

  console.warn(
    `[pootd-mail] Development ${kind} for ${to}: ${developmentHint}`,
  )
}

async function sendOtpEmail({ to, code }) {
  const message = otpEmail({
    code,
    expiresMinutes: config.otpExpiryMinutes,
  })

  await deliver({ to, message, kind: 'otp', developmentHint: code })
}

async function sendPasswordResetEmail({ to, url }) {
  const message = passwordResetEmail({ url })

  await deliver({
    to,
    message,
    kind: 'password_reset',
    developmentHint: url,
  })
}

async function sendWelcomeEmail({ to, displayName, username, url }) {
  const message = welcomeEmail({ displayName, username, url })

  await deliver({ to, message, kind: 'welcome', developmentHint: url })
}

/**
 * One mail per burst of direct messages. `idempotencyKey` is stable for the
 * batch (the newest queued message id), so two instances draining the same
 * queue cannot deliver two copies.
 */
async function sendMessageEmail({
  to,
  recipientName,
  senderName,
  senderUsername,
  messages,
  total,
  url,
  idempotencyKey,
}) {
  const message = messageEmail({
    recipientName,
    senderName,
    senderUsername,
    messages,
    total,
    url,
  })

  await deliver({
    to,
    message,
    kind: 'message',
    developmentHint: url,
    idempotencyKey,
  })
}

function emailFromDomain() {
  const match = /@([^>\s]+)/.exec(config.emailFrom || '')
  return match ? match[1].toLowerCase().replace(/[>.,;]+$/, '') : ''
}

/**
 * Reports whether the configured provider will accept mail, without sending
 * anything and without returning the API key. The operator-only
 * `GET /api/mail/health` route exposes it so a production misconfiguration can
 * be read with one request instead of guessing from a 502.
 */
async function checkMailProvider() {
  const base = {
    provider: config.mailProvider,
    from: config.emailFrom || null,
    fromDomain: emailFromDomain(),
  }

  if (config.mailProvider === 'resend') {
    try {
      const response = await fetch(RESEND_DOMAINS_ENDPOINT, {
        headers: {
          Authorization: `Bearer ${config.resendApiKey}`,
          'User-Agent': 'pootd-mail/1.0',
        },
        signal: AbortSignal.timeout(config.emailTimeoutMs),
      })
      const payload = parseJson(await response.text().catch(() => '')) ?? {}
      const domains = Array.isArray(payload.data) ? payload.data : []
      const match = domains.find(
        (domain) => String(domain?.name ?? '').toLowerCase() === base.fromDomain,
      )

      if (!response.ok) {
        return {
          ...base,
          ok: false,
          status: response.status,
          domainStatus: 'unknown',
          detail:
            payload.message ||
            payload.error ||
            `Resend answered ${response.status} for the configured key.`,
        }
      }

      return {
        ...base,
        // A key can be valid while the sending domain is still pending, which
        // is exactly the case that makes every send fail.
        ok: Boolean(match) && match.status === 'verified',
        status: response.status,
        domainStatus: match?.status ?? 'missing',
        detail: !base.fromDomain
          ? 'EMAIL_FROM has no domain part.'
          : match
            ? match.status === 'verified'
              ? null
              : `Resend reports this domain as "${match.status}".`
            : 'EMAIL_FROM is not on a domain added to this Resend account.',
      }
    } catch (error) {
      return {
        ...base,
        ok: false,
        status: 0,
        domainStatus: 'unknown',
        detail: describe(error),
      }
    }
  }

  if (config.mailProvider === 'smtp') {
    try {
      await getSmtpTransport().verify()
      return { ...base, ok: true, status: 0, domainStatus: 'n/a', detail: null }
    } catch (error) {
      return {
        ...base,
        ok: false,
        status: 0,
        domainStatus: 'n/a',
        detail: describe(error),
      }
    }
  }

  return {
    ...base,
    ok: false,
    status: 0,
    domainStatus: 'n/a',
    detail: 'No email provider configured (RESEND_API_KEY or SMTP_HOST).',
  }
}

module.exports = {
  sendMessageEmail,
  sendOtpEmail,
  sendPasswordResetEmail,
  sendWelcomeEmail,
  checkMailProvider,
}
