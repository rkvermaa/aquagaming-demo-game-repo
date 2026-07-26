'use strict';

const crypto = require('crypto');
const config = require('./config');

/**
 * AuthAuditLogger — writes structured JSON audit entries to stdout.
 *
 * Security constraints (architecture plan §2.7):
 *  - Mandatory fields: timestamp, event, ip, email_hash, outcome.
 *  - Forbidden fields: password, passwordHash, token, stack traces.
 *  - email_hash is HMAC-SHA256 of the submitted email with a server-side key
 *    (preserves traceability without storing PII in plain text in logs).
 *
 * Event types:
 *  LOGIN_SUCCESS       — credentials valid, token issued
 *  LOGIN_FAILURE       — credentials invalid (unknown email or wrong password)
 *  LOGIN_RATE_LIMITED  — IP is locked out
 *  LOGIN_BAD_REQUEST   — request body failed schema validation
 */

const EVENT = {
  SUCCESS: 'LOGIN_SUCCESS',
  FAILURE: 'LOGIN_FAILURE',
  RATE_LIMITED: 'LOGIN_RATE_LIMITED',
  BAD_REQUEST: 'LOGIN_BAD_REQUEST',
};

/**
 * Compute HMAC-SHA256 of the email for log traceability.
 * @param {string} email
 * @returns {string} hex digest
 */
function _emailHash(email) {
  return crypto
    .createHmac('sha256', config.auditHmacKey)
    .update((email || '').toLowerCase())
    .digest('hex');
}

/**
 * Write a structured audit log entry.
 * @param {object} params
 * @param {string} params.event   — one of EVENT.*
 * @param {string} params.ip      — source IP address
 * @param {string} [params.email] — submitted email (will be hashed before logging)
 * @param {string} params.outcome — human-readable outcome description
 */
function log({ event, ip, email, outcome }) {
  const entry = {
    timestamp: new Date().toISOString(),
    event,
    ip,
    email_hash: _emailHash(email || ''),
    outcome,
    // password, passwordHash, token are explicitly excluded
  };
  // Write to stdout; the platform log aggregator captures this stream.
  process.stdout.write(JSON.stringify(entry) + '\n');
}

module.exports = { log, EVENT };
