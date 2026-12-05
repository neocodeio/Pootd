const crypto = require('node:crypto')
const config = require('./config')
const {
  otpEmail,
  passwordResetEmail,
  welcomeEmail,
} = require('./email-templates')

const RESEND_ENDPOINT = 'https://api.resend.com/emails'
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
    lastError = new Error(
      `Resend rejected ${kind} with ${response.status}${detail ? `: ${detail}` : ''}`,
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
async function deliver({ to, message, kind, developmentHint }) {
  const idempotencyKey = crypto.randomUUID()

  if (config.resendApiKey) {
    await sendWithResend({ to, ...message, kind, idempotencyKey })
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

module.exports = {
  sendOtpEmail,
  sendPasswordResetEmail,
  sendWelcomeEmail,
}
