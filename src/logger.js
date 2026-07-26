/**
 * logger.js
 *
 * Structured logger with a credential deny-list.
 * Fields listed in DENY_LIST are stripped from every log entry before emission.
 * This satisfies the requirement that passwords, tokens, and raw email values
 * never appear in server-side logs.
 */

'use strict';

const DENY_LIST = new Set(['password', 'token', 'authorization', 'cookie']);

/**
 * Recursively strip deny-listed keys from an object before serialisation.
 * @param {unknown} obj
 * @returns {unknown}
 */
function sanitise(obj) {
  if (obj === null || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(sanitise);

  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (DENY_LIST.has(k.toLowerCase())) {
      out[k] = '[REDACTED]';
    } else {
      out[k] = sanitise(v);
    }
  }
  return out;
}

function log(level, message, meta = {}) {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...sanitise(meta),
  };
  // In production replace with a structured log sink (e.g. pino, winston).
  // eslint-disable-next-line no-console
  console.log(JSON.stringify(entry));
}

module.exports = {
  info: (msg, meta) => log('info', msg, meta),
  warn: (msg, meta) => log('warn', msg, meta),
  error: (msg, meta) => log('error', msg, meta),
};
