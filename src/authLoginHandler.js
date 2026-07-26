'use strict';

const { validateLoginBody } = require('./validator');
const { rateLimiter } = require('./rateLimiter');
const { authenticate } = require('./credentialService');
const { issue } = require('./tokenService');
const { log, EVENT } = require('./auditLogger');

/**
 * Fixed response envelopes (architecture plan §3.3 – §3.5).
 *
 * S3 — The 401 envelope MUST be byte-for-byte identical regardless of whether
 *      the failure is an unknown email or a wrong password.  We serialise once
 *      and reuse the same Buffer so there is zero variance.
 */
const BODY_401 = JSON.stringify({ error: 'invalid_credentials' });
const BODY_429 = JSON.stringify({ error: 'too_many_requests' });
const BODY_400 = JSON.stringify({ error: 'bad_request' });

/**
 * Extract the client IP address.
 *
 * S8 — Only trust X-Forwarded-For from a configured allowlist of known
 *      reverse-proxy CIDRs; use socket remote address otherwise.
 *
 * For this implementation we trust X-Forwarded-For when Express's
 * `trust proxy` setting is enabled (set in app.js).  Express normalises
 * req.ip accordingly.
 *
 * @param {import('express').Request} req
 * @returns {string}
 */
function extractIp(req) {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

/**
 * POST /auth/login handler.
 *
 * Data flow (architecture plan §4):
 *  1. Validate schema → 400 if invalid (does NOT increment rate-limit counter)
 *  2. Rate-limit check → 429 if locked out
 *  3. CredentialService.authenticate → 401 or 200
 *  4. Audit log on every terminal outcome
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
async function authLoginHandler(req, res) {
  const ip = extractIp(req);

  // ── Step 1: Schema validation ──────────────────────────────────────────────
  const validation = validateLoginBody(req.body);
  if (!validation.valid) {
    log({ event: EVENT.BAD_REQUEST, ip, email: req.body && req.body.email, outcome: 'bad_request' });
    return res
      .status(400)
      .set('Content-Type', 'application/json')
      .send(BODY_400);
  }

  const { email, password } = req.body;

  // ── Step 2: Rate-limit check ───────────────────────────────────────────────
  const { allowed } = rateLimiter.check(ip);
  if (!allowed) {
    log({ event: EVENT.RATE_LIMITED, ip, email, outcome: 'rate_limited' });
    return res
      .status(429)
      .set('Content-Type', 'application/json')
      .send(BODY_429);
  }

  // ── Step 3: Credential verification ───────────────────────────────────────
  let authResult;
  try {
    authResult = await authenticate(email, password);
  } catch (err) {
    // Unexpected internal error — do not leak detail
    log({ event: EVENT.FAILURE, ip, email, outcome: 'internal_error' });
    return res
      .status(500)
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ error: 'internal_error' }));
  }

  if (!authResult.success) {
    // Increment rate-limit counter on credential failure (not on 400)
    rateLimiter.increment(ip);
    log({ event: EVENT.FAILURE, ip, email, outcome: 'invalid_credentials' });
    // S3 — identical envelope for unknown email AND wrong password
    return res
      .status(401)
      .set('Content-Type', 'application/json')
      .send(BODY_401);
  }

  // ── Step 4: Issue token ────────────────────────────────────────────────────
  const { token, expiresAt } = issue(authResult.userId);
  log({ event: EVENT.SUCCESS, ip, email, outcome: 'login_success' });

  return res
    .status(200)
    .set('Content-Type', 'application/json')
    .json({ token, expiresAt });
}

module.exports = { authLoginHandler };
