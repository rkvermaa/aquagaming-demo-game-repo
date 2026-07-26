/**
 * middleware/validateLogin.js
 *
 * Validates that the request body contains both `email` and `password` fields.
 * Returns HTTP 400 with a generic, non-revealing body on any validation failure.
 * Credential values are never echoed back or written to logs.
 */

'use strict';

const logger = require('../logger');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateLogin(req, res, next) {
  const { email, password } = req.body || {};

  if (
    typeof email !== 'string' ||
    email.trim() === '' ||
    !EMAIL_RE.test(email.trim())
  ) {
    logger.warn('auth.bad_request', { reason: 'missing_or_invalid_email', ip: req.ip });
    return res.status(400).json({ error: 'invalid_request' });
  }

  if (typeof password !== 'string' || password.length === 0) {
    logger.warn('auth.bad_request', { reason: 'missing_password', ip: req.ip });
    return res.status(400).json({ error: 'invalid_request' });
  }

  next();
}

module.exports = validateLogin;
