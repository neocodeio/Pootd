const net = require('node:net')

/**
 * Request-IP handling for deployments behind a managed edge (Railway, Render,
 * Fly, …).
 *
 * Express only reads `X-Forwarded-For` for hops it trusts, and that header is
 * client-controlled, so trusting it blindly would let a caller invent a new
 * address per request and walk around the rate limiter. Instead only the
 * platform's own hops are trusted: their socket address is private, loopback or
 * carrier-grade NAT, which no request from the internet can be. A spoofed
 * header sent directly to the service is therefore ignored, while a real
 * client address forwarded by the edge is picked up.
 */

function normalizeIp(ip) {
  const value = String(ip ?? '').trim()
  return value.toLowerCase().startsWith('::ffff:') ? value.slice(7) : value
}

function isPrivateAddress(ip) {
  const value = normalizeIp(ip)
  if (!value) return false

  if (value === '::1' || value === '127.0.0.1') return true

  if (net.isIPv4(value)) {
    const [a, b] = value.split('.').map(Number)
    if (a === 10 || a === 127) return true
    if (a === 192 && b === 168) return true
    if (a === 172 && b >= 16 && b <= 31) return true
    // 100.64.0.0/10 — carrier-grade NAT, which is what Railway's private
    // network hands out.
    if (a === 100 && b >= 64 && b <= 127) return true
    if (a === 169 && b === 254) return true
    return false
  }

  // fc00::/7 unique-local, fe80::/10 link-local.
  return /^f[cd][0-9a-f]{0,2}:/i.test(value) || /^fe[89ab][0-9a-f]{0,2}:/i.test(value)
}

/** The predicate Express uses for `app.set('trust proxy', …)`. */
function trustProxyHops(ip) {
  return isPrivateAddress(ip)
}

module.exports = { isPrivateAddress, trustProxyHops }
