'use strict';

/**
 * Request body validator for POST /auth/login.
 *
 * Returns { valid: true } or { valid: false, reason: string }.
 * Does NOT log the submitted password at any point.
 *
 * Validation rules (architecture plan §2.2):
 *  - `email` must be present, a string, and match a basic RFC 5321 pattern.
 *  - `password` must be present and a non-empty string.
 */

// Minimal RFC 5321 email pattern — not exhaustive but catches obvious garbage.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * @param {object} body
 * @returns {{ valid: true } | { valid: false, reason: string }}
 */
function validateLoginBody(body) {
  if (!body || typeof body !== 'object') {
    return { valid: false, reason: 'Request body must be a JSON object' };
  }

  const { email, password } = body;

  if (email === undefined || email === null) {
    return { valid: false, reason: 'email is required' };
  }
  if (typeof email !== 'string' || !EMAIL_RE.test(email.trim())) {
    return { valid: false, reason: 'email must be a valid email address' };
  }

  if (password === undefined || password === null) {
    return { valid: false, reason: 'password is required' };
  }
  if (typeof password !== 'string' || password.length === 0) {
    return { valid: false, reason: 'password must be a non-empty string' };
  }

  return { valid: true };
}

module.exports = { validateLoginBody };
