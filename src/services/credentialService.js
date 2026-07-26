/**
 * services/credentialService.js
 *
 * Credential lookup and password verification.
 *
 * Security properties enforced here:
 *   1. Passwords are compared using bcrypt.compare (constant-time).
 *   2. When the email is not found a DUMMY hash comparison is performed so
 *      that the response time is indistinguishable from a wrong-password
 *      attempt (timing-oracle mitigation, R1 in the plan).
 *   3. The plain-text password is never written to any log, error, or trace.
 *   4. Both failure modes (unknown email, wrong password) return the same
 *      generic result so callers cannot distinguish them.
 */

'use strict';

const bcrypt = require('bcrypt');
const db = require('../db');

// A pre-computed dummy hash used to equalise timing on unknown-email paths.
// Cost factor 12 matches the minimum approved cost for stored hashes.
const BCRYPT_COST = 12;

// Lazily initialised so module load is fast.
let _dummyHash = null;
async function getDummyHash() {
  if (!_dummyHash) {
    _dummyHash = await bcrypt.hash('__dummy_password_for_timing__', BCRYPT_COST);
  }
  return _dummyHash;
}

/**
 * Hash a plain-text password for storage.
 * Used during registration / test setup.
 * @param {string} plainText
 * @returns {Promise<string>}
 */
async function hashPassword(plainText) {
  return bcrypt.hash(plainText, BCRYPT_COST);
}

/**
 * Verify credentials.
 *
 * @param {string} email
 * @param {string} password  – plain text; discarded immediately after comparison
 * @returns {Promise<{ ok: true, playerId: string } | { ok: false }>}
 */
async function verifyCredentials(email, password) {
  const record = db.findByEmail(email);

  if (!record) {
    // Unknown email: run a dummy comparison to equalise timing.
    const dummy = await getDummyHash();
    await bcrypt.compare(password, dummy);
    // Discard password reference (JS GC will collect it; we do not hold it).
    return { ok: false };
  }

  const match = await bcrypt.compare(password, record.passwordHash);
  // Plain-text password is no longer referenced after this point.

  if (!match) {
    return { ok: false };
  }

  return { ok: true, playerId: record.id };
}

module.exports = { verifyCredentials, hashPassword };
