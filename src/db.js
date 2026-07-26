/**
 * db.js
 *
 * In-memory player store.  Replace with a real database adapter in production.
 *
 * Passwords are stored ONLY as bcrypt hashes (cost ≥ 12).
 * Plain-text passwords are never persisted here or anywhere else.
 */

'use strict';

// Map<email_lowercase, { id: string, passwordHash: string }>
const players = new Map();

/**
 * Find a player record by email (case-insensitive).
 * @param {string} email
 * @returns {{ id: string, passwordHash: string } | undefined}
 */
function findByEmail(email) {
  return players.get(email.toLowerCase().trim());
}

/**
 * Insert a player record.  Only called during registration / test setup.
 * @param {string} id
 * @param {string} email
 * @param {string} passwordHash  – bcrypt hash, never plain text
 */
function insertPlayer(id, email, passwordHash) {
  players.set(email.toLowerCase().trim(), { id, passwordHash });
}

/**
 * Clear all records (test helper only).
 */
function clear() {
  players.clear();
}

module.exports = { findByEmail, insertPlayer, clear };
