/**
 * authService.js
 *
 * Authentication service — token issuance for the "Remember me" feature.
 *
 * Key contracts (from architecture plan §2.3 and §3):
 *  - rememberMe is the SOLE source of truth for token lifetime.
 *  - 30-day token: exp = iat + 2592000 seconds.
 *  - Session token: exp = iat + SESSION_TTL_SECONDS (default 3600 s / 1 hour).
 *  - rememberMe absent or non-boolean → 422.
 *  - Every login issues a brand-new token; there is no extend path.
 *  - Failure paths return no token.
 */

'use strict';

const jwt = require('jsonwebtoken');

// In a real deployment these come from environment variables / secrets manager.
const JWT_SECRET = process.env.JWT_SECRET || 'aquagaming-dev-secret-do-not-use-in-prod';
const SESSION_TTL_SECONDS = parseInt(process.env.SESSION_TTL_SECONDS || '3600', 10);
const REMEMBER_ME_TTL_SECONDS = 30 * 24 * 60 * 60; // 2592000

/**
 * Simulated user store.  Replace with a real DB lookup in production.
 * Passwords are stored as plain strings here only for demo purposes.
 */
const USERS = {
  'player@example.com': { password: 'correct-password', locked: false },
  'locked@example.com': { password: 'any',              locked: true  },
};

/**
 * Validate the login request body.
 *
 * @param {object} body - Parsed JSON request body.
 * @returns {{ valid: boolean, error?: string }}
 */
function validateLoginBody(body) {
  if (!body || typeof body !== 'object') {
    return { valid: false, error: 'Request body must be a JSON object.' };
  }
  if (typeof body.username !== 'string' || body.username.trim() === '') {
    return { valid: false, error: '"username" is required and must be a non-empty string.' };
  }
  if (typeof body.password !== 'string' || body.password === '') {
    return { valid: false, error: '"password" is required and must be a non-empty string.' };
  }
  if (typeof body.rememberMe !== 'boolean') {
    return { valid: false, error: '"rememberMe" is required and must be a boolean.' };
  }
  return { valid: true };
}

/**
 * Issue a signed JWT whose lifetime is determined solely by rememberMe.
 *
 * @param {string}  username
 * @param {boolean} rememberMe
 * @returns {{ token: string, expiresAt: string|null }}
 */
function issueToken(username, rememberMe) {
  const ttl = rememberMe ? REMEMBER_ME_TTL_SECONDS : SESSION_TTL_SECONDS;
  const iat = Math.floor(Date.now() / 1000);
  const exp = iat + ttl;

  const payload = { sub: username, iat, exp };
  const token = jwt.sign(payload, JWT_SECRET, { algorithm: 'HS256' });

  // expiresAt is informational only; the authoritative lifetime is the exp claim.
  const expiresAt = rememberMe ? new Date(exp * 1000).toISOString() : null;

  return { token, expiresAt };
}

/**
 * Handle a POST /auth/login request.
 *
 * @param {object} body - Parsed request body.
 * @returns {{ status: number, body: object }}
 */
function login(body) {
  // 1. Validate shape — 422 if rememberMe is absent or wrong type.
  const validation = validateLoginBody(body);
  if (!validation.valid) {
    return { status: 422, body: { error: validation.error } };
  }

  const { username, password, rememberMe } = body;
  const user = USERS[username];

  // 2. Unknown user → 401.
  if (!user) {
    return { status: 401, body: { error: 'Invalid credentials.' } };
  }

  // 3. Locked account → 403.
  if (user.locked) {
    return { status: 403, body: { error: 'Account is locked.' } };
  }

  // 4. Wrong password → 401.
  if (user.password !== password) {
    return { status: 401, body: { error: 'Invalid credentials.' } };
  }

  // 5. Success — issue a fresh token.  Lifetime derived solely from rememberMe.
  const { token, expiresAt } = issueToken(username, rememberMe);
  return { status: 200, body: { token, expiresAt } };
}

module.exports = { login, validateLoginBody, issueToken, REMEMBER_ME_TTL_SECONDS, SESSION_TTL_SECONDS };
