/**
 * routes/auth.js
 *
 * POST /auth/login
 *
 * Flow (matches architecture plan §4):
 *   1. Rate-limit check (before any DB query)
 *   2. Request validation (400 on missing/malformed fields)
 *   3. Credential lookup & verification
 *   4. On failure: increment rate-limit counter, return 401 (empty body)
 *   5. On success: reset rate-limit counter, issue JWT, return 200 { token }
 */

'use strict';

const express = require('express');
const validateLogin = require('../middleware/validateLogin');
const { checkRateLimit, recordFailure, recordSuccess } = require('../middleware/rateLimiter');
const { verifyCredentials } = require('../services/credentialService');
const { issueToken } = require('../services/tokenService');
const logger = require('../logger');

const router = express.Router();

router.post(
  '/login',
  checkRateLimit,    // Step 1 – must be first
  validateLogin,     // Step 2
  async (req, res) => {
    const ip = req.ip;
    const { email, password } = req.body;

    let result;
    try {
      result = await verifyCredentials(email, password);
    } catch (err) {
      // Internal error: do not reveal details; treat as auth failure.
      logger.error('credential_verification_error', { message: err.message, ip });
      recordFailure(ip);
      return res.status(401).end();
    }

    if (!result.ok) {
      // Step 4 – failure path
      recordFailure(ip);
      logger.warn('auth.failure', { ip });
      // HTTP 401 with empty body – no distinguishing detail (AC-2, AC-3)
      return res.status(401).end();
    }

    // Step 5 – success path
    recordSuccess(ip);
    const token = issueToken(result.playerId);
    logger.info('auth.success', { ip });
    // Token value is NOT logged (deny-list in logger.js covers it).
    return res.status(200).json({ token });
  }
);

module.exports = router;
