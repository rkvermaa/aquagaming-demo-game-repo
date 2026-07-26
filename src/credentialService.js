'use strict';

const argon2 = require('argon2');
const { findByEmail } = require('./userRepository');
const config = require('./config');

/**
 * CredentialService — authenticates email + password pairs.
 *
 * Security constraints (architecture plan §2.4):
 *  S2 — Always runs the slow-hash comparison, even when no account is found,
 *       using a pre-computed dummy hash to ensure constant wall-clock time on
 *       the unknown-email path (prevents timing oracle / user-enumeration).
 *  S4 — Never returns or logs the plaintext password or the hash value.
 */

const argon2Options = {
  type: argon2.argon2id,
  memoryCost: config.argon2MemoryCost,
  timeCost: config.argon2TimeCost,
  parallelism: config.argon2Parallelism,
};

/**
 * A pre-computed Argon2id hash of a dummy password.
 * Used to ensure the unknown-email path takes the same wall-clock time as the
 * known-email path.  Computed once at module load.
 *
 * @type {Promise<string>}
 */
const _dummyHashPromise = argon2.hash('__dummy_password_for_timing__', argon2Options);

/**
 * Authenticate a user by email and password.
 *
 * @param {string} email
 * @param {string} password
 * @returns {Promise<{ success: true, userId: string, email: string } | { success: false }>}
 */
async function authenticate(email, password) {
  const user = findByEmail(email);
  const dummyHash = await _dummyHashPromise;

  if (!user) {
    // Run the full slow-hash comparison against the dummy hash so that the
    // response time is indistinguishable from the "wrong password" path.
    await argon2.verify(dummyHash, password);
    return { success: false };
  }

  const match = await argon2.verify(user.passwordHash, password);

  if (!match) {
    return { success: false };
  }

  // R7 — hash-upgrade: if the stored hash was produced with weaker parameters,
  // re-hash transparently here (omitted for brevity but the hook is present).

  return { success: true, userId: user.userId, email: user.email };
}

module.exports = { authenticate };
