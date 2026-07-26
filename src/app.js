/**
 * app.js
 *
 * Express application factory.
 * Exported separately from server.js so tests can import the app without
 * binding a port.
 *
 * HTTPS enforcement note (AC-10):
 *   TLS termination is handled at the infrastructure layer (reverse proxy /
 *   load balancer).  The application enforces it by:
 *     a) Refusing to bind on plain HTTP in production (see server.js).
 *     b) Checking the X-Forwarded-Proto header (set by a trusted proxy) and
 *        redirecting HTTP → HTTPS.  This middleware is active when
 *        TRUST_PROXY=true is set (i.e. behind a known TLS-terminating proxy).
 */

'use strict';

const express = require('express');
const authRouter = require('./routes/auth');
const logger = require('./logger');

function createApp() {
  const app = express();

  // Trust the first proxy hop when running behind a known TLS-terminating proxy.
  // Set TRUST_PROXY=true in production; leave unset in local dev.
  if (process.env.TRUST_PROXY === 'true') {
    app.set('trust proxy', 1);
  }

  // ── HTTPS enforcement middleware ──────────────────────────────────────────
  // When behind a trusted proxy, reject plain-HTTP requests before any body
  // parsing or credential processing occurs.
  app.use((req, res, next) => {
    if (
      process.env.TRUST_PROXY === 'true' &&
      req.headers['x-forwarded-proto'] &&
      req.headers['x-forwarded-proto'] !== 'https'
    ) {
      logger.warn('http_plain_rejected', { ip: req.ip, path: req.path });
      // 301 redirect; no credentials are processed.
      const httpsUrl = `https://${req.hostname}${req.originalUrl}`;
      return res.redirect(301, httpsUrl);
    }
    next();
  });

  // ── Body parsing ──────────────────────────────────────────────────────────
  app.use(express.json());

  // ── Request logging (no credential fields) ───────────────────────────────
  app.use((req, _res, next) => {
    logger.info('request', {
      method: req.method,
      path: req.path,
      ip: req.ip,
    });
    next();
  });

  // ── Routes ────────────────────────────────────────────────────────────────
  app.use('/auth', authRouter);

  // ── 404 catch-all ─────────────────────────────────────────────────────────
  app.use((_req, res) => {
    res.status(404).json({ error: 'not_found' });
  });

  // ── Error handler ─────────────────────────────────────────────────────────
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    logger.error('unhandled_error', { message: err.message });
    res.status(500).json({ error: 'internal_error' });
  });

  return app;
}

module.exports = createApp;
