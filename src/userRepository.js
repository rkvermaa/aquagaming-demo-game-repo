'use strict';

const argon2 = require('argon2');
const config = require('./config');

/**
 * UserRepository — manages the user store.
 *
 * In production this wraps a parameterised SQL query against a real database.
 * For this demo the store is an in-memory Map seeded at startup.
 *
 * Security constraints:
 *  - The password column stores ONLY the Argon2id encoded hash string.
 *  - No plaintext password is ever stored, logged, or returned.
 *  - All queries are parameterised (no string interpolation).
 */

const argon2Options = {
  type: argon2.argon2id,
  memoryCost: config.argon2MemoryCost,
  timeCost: config.argon2TimeCost,
  parallelism: config.argon2Parallelism,
};

/**
 * Hash a plaintext password using Argon2id.
 * Used during user registration (seeding) only.
 * @param {string} plaintext
 * @returns {Promise<string>} encoded hash string
 */
async function hashPassword(plaintext) {
  return argon2.hash(plaintext, argon2Options);
}

/**
 * Verify a plaintext password against a stored Argon2id hash.
 * @param {string} plaintext
 * @param {string} storedHash
 * @returns {Promise<boolean>}
 */
async function verifyPassword(plaintext, storedHash) {
  return argon2.verify(storedHash, plaintext);
}

// ---------------------------------------------------------------------------
// In-memory user store (replace with DB in production)
// ---------------------------------------------------------------------------

/** @type {Map<string, { userId: string, email: string, passwordHash: string }>} */
const _users = new Map();

/**
 * Seed a test user.  Called during app startup or test setup.
 * @param {string} userId
 * @param {string} email
 * @param {string} plaintextPassword
 */
async function seedUser(userId, email, plaintextPassword) {
  const passwordHash = await hashPassword(plaintextPassword);
  _users.set(email.toLowerCase(), { userId, email: email.toLowerCase(), passwordHash });
}

/**
 * Find a user record by email address.
 * Returns null if not found — never throws.
 * @param {string} email
 * @returns {{ userId: string, email: string, passwordHash: string } | null}
 */
function findByEmail(email) {
  return _users.get(email.toLowerCase()) || null;
}

/** Clear all users — for test isolation only. */
function _clearAll() {
  _users.clear();
}

module.exports = { hashPassword, verifyPassword, seedUser, findByEmail, _clearAll };
