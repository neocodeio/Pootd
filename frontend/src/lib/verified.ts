// Accounts that carry the verification badge. The badge is rendered next to
// the display name wherever a profile appears, so this list is the single
// source of truth; add a username here to verify that account.

// The platform founder: their badge renders the Pootd icon next to the seal
// and the tooltip reads «مؤسس بوتد».
const FOUNDER_USERNAME = 'amin'

const VERIFIED_USERNAMES = new Set(['amin', 'ali'])

export function isVerified(username: string | undefined | null): boolean {
  return Boolean(username && VERIFIED_USERNAMES.has(username.toLowerCase()))
}

export function isFounder(username: string | undefined | null): boolean {
  return Boolean(username && FOUNDER_USERNAME === username.toLowerCase())
}
