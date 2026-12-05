import crypto from 'node:crypto';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I

/** Human-friendly application reference, e.g. VSA-2026-7KQ2M9. */
export function generateReference() {
  const bytes = crypto.randomBytes(6);
  let suffix = '';
  for (const byte of bytes) suffix += ALPHABET[byte % ALPHABET.length];
  return `VSA-${new Date().getFullYear()}-${suffix}`;
}

/** Opaque refresh token (returned to the client once, stored only as a hash). */
export function generateRefreshToken() {
  return crypto.randomBytes(48).toString('base64url');
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/** Sandbox payment reference, e.g. PAY-8J2K4L9Q. */
export function generatePaymentReference() {
  const bytes = crypto.randomBytes(5);
  let suffix = '';
  for (const byte of bytes) suffix += ALPHABET[byte % ALPHABET.length];
  return `PAY-${suffix}`;
}
