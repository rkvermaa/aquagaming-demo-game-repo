/**
 * server.js — Express HTTP server exposing POST /auth/login.
 */

'use strict';

const express = require('express');
const { login } = require('./authService');

const app = express();
app.use(express.json());

/**
 * POST /auth/login
 *
 * Request body: { username: string, password: string, rememberMe: boolean }
 *
 * 200 → { token: string, expiresAt: string|null }
 * 401 → { error: string }   (bad credentials)
 * 403 → { error: string }   (account locked)
 * 422 → { error: string }   (validation failure — rememberMe absent/wrong type)
 */
app.post('/auth/login', (req, res) => {
  const result = login(req.body);
  return res.status(result.status).json(result.body);
});

// Health check — useful for integration environments.
app.get('/health', (_req, res) => res.json({ status: 'ok' }));

const PORT = process.env.PORT || 3001;

/* istanbul ignore next */
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Auth server listening on port ${PORT}`);
  });
}

module.exports = app;
