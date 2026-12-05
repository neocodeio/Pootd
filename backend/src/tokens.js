const crypto = require('node:crypto')
const config = require('./config')

/**
 * Short-lived proof that the caller is the one who started this signup.
 *
 * The verify screen uses it to correct a mistyped email address. A bare user id
 * is not enough — profile ids are public — so the signup response carries an
 * HMAC-signed token instead. It expires with the signup session and is never
 * stored on the server.
 */
const TOKEN_TTL_MS = 30 * 60 * 1000

function signEmailChangeToken({ userId, email, now = Date.now() }) {
  const payload = Buffer.from(
    JSON.stringify({ u: userId, e: email.toLowerCase(), x: now + TOKEN_TTL_MS }),
  ).toString('base64url')
  const signature = crypto
    .createHmac('sha256', config.otpSecret)
    .update(payload)
    .digest('base64url')
  return `${payload}.${signature}`
}

function verifyEmailChangeToken(token, now = Date.now()) {
  if (typeof token !== 'string' || token.length > 2048) return null

  const separator = token.lastIndexOf('.')
  if (separator <= 0) return null

  const payload = token.slice(0, separator)
  const signature = token.slice(separator + 1)
  const expected = crypto
    .createHmac('sha256', config.otpSecret)
    .update(payload)
    .digest('base64url')

  const given = Buffer.from(signature)
  const wanted = Buffer.from(expected)
  if (given.length !== wanted.length || !crypto.timingSafeEqual(given, wanted)) return null

  let claim = null
  try {
    claim = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
  } catch {
    return null
  }

  if (
    !claim ||
    typeof claim.u !== 'string' ||
    typeof claim.e !== 'string' ||
    typeof claim.x !== 'number'
  ) {
    return null
  }

  if (!Number.isFinite(claim.x) || claim.x < now) return null

  return { userId: claim.u, email: claim.e.toLowerCase() }
}

module.exports = { TOKEN_TTL_MS, signEmailChangeToken, verifyEmailChangeToken }
