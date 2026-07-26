'use strict';

const jwt = require('jsonwebtoken');
const { randomUUID } = require('crypto');
const config = require('./config');

/**
 * SessionTokenService — issues and verifies signed JWTs.
 *
 * Security constraints (architecture plan §2.5):
 *  S5 — JWT is signed; a tampered payload is rejected by verify().
 *  S6 — JWT carries `exp`; expired tokens are rejected.
 *  R5 — `kid` claim included in header to support future key rotation.
 *
 * Claims (§3.6):
 *  sub  — userId (UUID)
 *  iat  — Unix epoch, time of issue
 *  exp  — iat + jwtExpirySeconds (default 3600)
 *  jti  — UUID v4, unique per token (enables future revocation)
 *  iss  — "aztech-demo"
 */

const SIGNING_OPTIONS = {
  algorithm: 'HS256',
  issuer: config.jwtIssuer,
  keyid: 'v1', // kid — supports future key rotation
};

/**
 * Issue a signed JWT for the given userId.
 * @param {string} userId
 * @returns {{ token: string, expiresAt: string }}
 */
function issue(userId) {
  const now = Math.floor(Date.now() / 1000);
  const exp = now + config.jwtExpirySeconds;

  const payload = {
    sub: userId,
    iat: now,
    exp,
    jti: randomUUID(),
    iss: config.jwtIssuer,
  };

  const token = jwt.sign(payload, config.jwtSecret, {
    algorithm: SIGNING_OPTIONS.algorithm,
    keyid: SIGNING_OPTIONS.keyid,
    // iat and exp are already in payload; do not let jsonwebtoken override them
    noTimestamp: true,
  });

  const expiresAt = new Date(exp * 1000).toISOString();
  return { token, expiresAt };
}

/**
 * Verify a JWT and return its decoded claims, or null if invalid/expired.
 * @param {string} token
 * @returns {object | null}
 */
function verify(token) {
  try {
    return jwt.verify(token, config.jwtSecret, {
      algorithms: ['HS256'],
      issuer: config.jwtIssuer,
    });
  } catch {
    return null;
  }
}

module.exports = { issue, verify };
