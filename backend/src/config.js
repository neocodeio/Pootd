const path = require('node:path')
const dotenv = require('dotenv')

dotenv.config({ path: path.join(__dirname, '..', '.env') })

function readString(name, fallback = '') {
  const value = process.env[name]
  return typeof value === 'string' ? value.trim() : fallback
}

function readNumber(name, fallback, min, max) {
  const raw = readString(name)
  if (!raw) return fallback
  const value = Number(raw)
  if (!Number.isFinite(value) || !Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${name} must be an integer between ${min} and ${max}.`)
  }
  return value
}

function readBoolean(name, fallback = false) {
  const raw = readString(name).toLowerCase()
  if (!raw) return fallback
  if (raw === 'true' || raw === '1') return true
  if (raw === 'false' || raw === '0') return false
  throw new Error(`${name} must be true or false.`)
}

function required(name) {
  const value = readString(name)
  if (!value) throw new Error(`Missing required environment variable: ${name}`)
  return value
}

const nodeEnv = readString('NODE_ENV', 'development')
const isProduction = nodeEnv === 'production'
const supabaseUrl = required('SUPABASE_URL')
const supabaseServiceRoleKey = required('SUPABASE_SERVICE_ROLE_KEY')
const otpSecret = required('OTP_SECRET')

if (!/^https?:\/\//i.test(supabaseUrl)) {
  throw new Error('SUPABASE_URL must start with http:// or https://')
}

if (otpSecret.length < 32) {
  throw new Error('OTP_SECRET must be at least 32 characters long.')
}

const appOrigins = readString(
  'APP_ORIGINS',
  'http://localhost:5173,http://localhost:5198,http://127.0.0.1:5173,http://127.0.0.1:5198',
)
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)

// The origin used for links inside emails (password reset, welcome). It has to
// be a single canonical origin, so it defaults to the first entry of
// APP_ORIGINS and can be overridden with APP_ORIGIN.
const appOrigin = (readString('APP_ORIGIN') || appOrigins[0] || '').replace(/\/+$/, '')

if (appOrigin && !/^https?:\/\//i.test(appOrigin)) {
  throw new Error('APP_ORIGIN must start with http:// or https://')
}

// Railway (and every other managed proxy) forwards the caller's address in
// X-Forwarded-For. Without trusting that one hop every request looks like it
// came from the proxy, so the per-IP auth limiter would throttle the entire
// platform instead of one abuser. Enable it with TRUST_PROXY, or let Railway's
// own runtime variables turn it on automatically.
const onRailway = Boolean(
  process.env.RAILWAY_ENVIRONMENT ||
    process.env.RAILWAY_ENVIRONMENT_ID ||
    process.env.RAILWAY_PROJECT_ID ||
    process.env.RAILWAY_PUBLIC_DOMAIN ||
    process.env.RAILWAY_PRIVATE_DOMAIN,
)
const trustProxy = readBoolean('TRUST_PROXY', false) || onRailway

const resendApiKey = readString('RESEND_API_KEY')
const smtpHost = readString('SMTP_HOST')
const smtpUser = readString('SMTP_USER')
const smtpPass = readString('SMTP_PASS')
// The canonical Pootd sender on the verified domain. Only used when Resend is
// configured; SMTP_USER stays the fallback for mailbox-style SMTP servers,
// because with Resend it is the literal string "resend".
const DEFAULT_RESEND_FROM = 'Pootd <no-reply@pootd.app>'
const configuredFrom = readString('EMAIL_FROM')
const emailFrom = configuredFrom || (resendApiKey ? DEFAULT_RESEND_FROM : smtpUser)
const mailProvider = resendApiKey ? 'resend' : smtpHost ? 'smtp' : 'console'
const emailFromLooksValid = /^(?:[^<>]*<\s*)?[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+\s*>?$/.test(emailFrom)

// A broken mail configuration must not take the whole service down: the auth
// API still has to answer so the app can show a real error instead of a bare
// 502 from the platform. Sends fail loudly per request and the log says why.
if (isProduction && mailProvider === 'console') {
  console.error(
    '[pootd-mail] No email provider configured (RESEND_API_KEY or SMTP_HOST). Signup, OTP resend and password reset will answer 502 until one is set.',
  )
}

if (mailProvider === 'resend' && !configuredFrom) {
  console.warn(
    `[pootd-mail] EMAIL_FROM is not set; sending as "${DEFAULT_RESEND_FROM}". Set EMAIL_FROM to change it.`,
  )
}

if (mailProvider !== 'console' && !emailFrom) {
  console.error(
    '[pootd-mail] EMAIL_FROM is missing, so every send will fail. Set e.g. EMAIL_FROM=Pootd <no-reply@pootd.app>.',
  )
} else if (emailFrom && !emailFromLooksValid) {
  console.error(
    `[pootd-mail] EMAIL_FROM ("${emailFrom}") is not a valid address; Resend will reject it. Expected EMAIL_FROM=Pootd <no-reply@pootd.app>.`,
  )
}

if (mailProvider === 'smtp' && (!smtpUser || !smtpPass)) {
  console.error(
    '[pootd-mail] SMTP_HOST is set without SMTP_USER/SMTP_PASS; most providers reject that.',
  )
}

if (isProduction && /localhost|127\.0\.0\.1/i.test(appOrigin)) {
  console.warn(
    '[pootd-mail] APP_ORIGIN points at localhost, so links inside emails will not work in production. Set APP_ORIGIN to the public origin.',
  )
}

if (!isProduction && !resendApiKey && !smtpHost) {
  console.warn('[pootd-otp] No email provider configured. OTP codes will be printed to this console.')
}

module.exports = {
  nodeEnv,
  isProduction,
  port: readNumber('PORT', 3000, 1, 65535),
  trustProxy,
  appOrigins,
  supabaseUrl,
  supabaseServiceRoleKey,
  otpSecret,
  otpExpiryMinutes: readNumber('OTP_EXPIRY_MINUTES', 10, 1, 60),
  otpResendSeconds: readNumber('OTP_RESEND_SECONDS', 60, 15, 300),
  otpMaxAttempts: readNumber('OTP_MAX_ATTEMPTS', 5, 3, 10),
  otpMaxTotalAttempts: readNumber('OTP_MAX_TOTAL_ATTEMPTS', 20, 5, 100),
  otpMaxPerWindow: readNumber('OTP_MAX_PER_WINDOW', 5, 1, 20),
  otpWindowMinutes: readNumber('OTP_WINDOW_MINUTES', 15, 1, 60),
  resendApiKey,
  smtpHost,
  smtpPort: readNumber('SMTP_PORT', 587, 1, 65535),
  smtpSecure: readBoolean('SMTP_SECURE', false),
  smtpUser,
  smtpPass,
  mailProvider,
  emailFrom,
  emailReplyTo: readString('EMAIL_REPLY_TO'),
  emailTimeoutMs: readNumber('EMAIL_TIMEOUT_MS', 10_000, 1_000, 60_000),
  // Direct-message emails: one mail per quiet burst and per conversation, then
  // a cooldown before that conversation can mail again.
  messageEmails: readBoolean('MESSAGE_EMAILS', true),
  messageEmailDelaySeconds: readNumber('MESSAGE_EMAIL_DELAY_SECONDS', 60, 10, 3_600),
  messageEmailCooldownMinutes: readNumber('MESSAGE_EMAIL_COOLDOWN_MINUTES', 30, 1, 1_440),
  messageEmailPollSeconds: readNumber('MESSAGE_EMAIL_POLL_SECONDS', 20, 5, 600),
  appOrigin,
}
