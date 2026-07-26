/**
 * server.js
 *
 * Production entry point.
 *
 * In production, bind only on HTTPS.  Plain HTTP is either refused or
 * redirected (see app.js HTTPS enforcement middleware + TRUST_PROXY).
 *
 * For local development without a TLS-terminating proxy, set
 * ALLOW_HTTP=true to bind on plain HTTP (never use with real credentials).
 */

'use strict';

const fs = require('fs');
const http = require('http');
const https = require('https');
const createApp = require('./app');

const PORT = parseInt(process.env.PORT || '3000', 10);
const HTTPS_PORT = parseInt(process.env.HTTPS_PORT || '3443', 10);

const app = createApp();

if (process.env.ALLOW_HTTP === 'true') {
  // Development only – plain HTTP.
  http.createServer(app).listen(PORT, () => {
    // eslint-disable-next-line no-console
    console.log(`[DEV] HTTP server listening on port ${PORT}`);
  });
} else {
  // Production – HTTPS only.
  const tlsOptions = {
    key: fs.readFileSync(process.env.TLS_KEY_PATH || '/run/secrets/tls.key'),
    cert: fs.readFileSync(process.env.TLS_CERT_PATH || '/run/secrets/tls.cert'),
  };
  https.createServer(tlsOptions, app).listen(HTTPS_PORT, () => {
    // eslint-disable-next-line no-console
    console.log(`HTTPS server listening on port ${HTTPS_PORT}`);
  });
}
