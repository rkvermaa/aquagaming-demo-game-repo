'use strict';

const express = require('express');
const path = require('path');
const { authLoginHandler } = require('./authLoginHandler');

/**
 * Build and return the Express application.
 * Separated from server.js so tests can import the app without binding a port.
 */
function createApp() {
  const app = express();

  // Trust the first proxy hop (for X-Forwarded-For → req.ip normalisation).
  // In production, set this to the number of trusted proxy hops or a CIDR list.
  app.set('trust proxy', 1);

  // Parse JSON bodies
  app.use(express.json());

  // ── Auth routes ────────────────────────────────────────────────────────────
  app.post('/auth/login', authLoginHandler);

  // ── Login UI (WCAG 2.1 AA) ─────────────────────────────────────────────────
  app.use(express.static(path.join(__dirname, '..', 'public')));

  // ── Global error handler — never leak internal detail ─────────────────────
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, _next) => {
    res.status(500).json({ error: 'internal_error' });
  });

  return app;
}

module.exports = { createApp };
