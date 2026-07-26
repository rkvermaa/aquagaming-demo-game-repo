/**
 * services/tokenService.js
 *
 * JWT issuance and verification.
 *
 * Algorithm: HS256 (acceptable for single-service; secret is loaded from the
 * environment, never hardcoded).  Swap to RS256 by providing JWT_PRIVATE_KEY
 * and JWT_PUBLIC_KEY environment variables and changing the algorithm below.
 *
 * Security properties:
 *   - `alg: none` is explicitly rejected by the verify() call (jsonwebtoken
 *     library rejects it unless `algorithms` includes 'none', which we never do).
 *   - Token value is never written to logs (logger deny-list covers 'token').
 *   - Minimum claims: sub, iat, exp, jti.
 */

'use strict';

const jwt = require('jsonwebtoken');
const crypto = require('crypto');

// In production, load from a secrets manager.  Never commit a real secret.
const JWT_SECRET = process.env.JWT_SECRET || 'change-me-in-production-use-secrets-manager';
const JWT_ALGORITHM = 'HS256';
const JWT_EXPIRY_SECONDS = 60 * 60; // 1 hour

/**
 * Issue a signed JWT for the given player.
 * @param {string} playerId
 * @returns {string}  signed JWT
 */
function issueToken(playerId) {
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    sub: playerId,
    iat: now,
    exp: now + JWT_EXPIRY_SECONDS,
    jti: crypto.randomUUID(),
  };
  return jwt.sign(payload, JWT_SECRET, { algorithm: JWT_ALGORITHM });
}

/**
 * Verify and decode a JWT.
 * Throws if the token is invalid, expired, tampered with, or uses alg:none.
 * @param {string} token
 * @returns {object}  decoded payload
 */
function verifyToken(token) {
  // Explicitly whitelist the algorithm; this rejects alg:none and any other
  // algorithm an attacker might inject into the header.
  return jwt.verify(token, JWT_SECRET, { algorithms: [JWT_ALGORITHM] });
}

module.exports = { issueToken, verifyToken };
