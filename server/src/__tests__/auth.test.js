/**
 * auth.test.js
 *
 * Tests for POST /auth/login covering every signed-off acceptance criterion.
 *
 * AC mapping:
 *  AC-2  session token (rememberMe: false) → no persistent expiry
 *  AC-3  30-day token (rememberMe: true)   → exp = iat + 2592000 ±60 s
 *  AC-4  rememberMe is the sole source of truth; field is required
 *  AC-5  each login issues a fresh token; re-login with false gives short token
 *  AC-7  failure paths return no token regardless of rememberMe value
 */

'use strict';

const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../server');
const { REMEMBER_ME_TTL_SECONDS, SESSION_TTL_SECONDS } = require('../authService');

const JWT_SECRET = process.env.JWT_SECRET || 'aquagaming-dev-secret-do-not-use-in-prod';
const CLOCK_SKEW_TOLERANCE_S = 60; // ±60 s as per AC-3

const VALID_USER = { username: 'player@example.com', password: 'correct-password' };
const LOCKED_USER = { username: 'locked@example.com', password: 'any' };

// ---------------------------------------------------------------------------
// Helper: decode token without verifying (we verify separately)
// ---------------------------------------------------------------------------
function decodeToken(token) {
  return jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
}

// ---------------------------------------------------------------------------
// AC-4: rememberMe field is required and must be a boolean
// ---------------------------------------------------------------------------
describe('POST /auth/login — validation (AC-4)', () => {
  test('returns 422 when rememberMe is absent', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ username: VALID_USER.username, password: VALID_USER.password });

    expect(res.status).toBe(422);
    expect(res.body).not.toHaveProperty('token');
  });

  test('returns 422 when rememberMe is a string "true"', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ ...VALID_USER, rememberMe: 'true' });

    expect(res.status).toBe(422);
    expect(res.body).not.toHaveProperty('token');
  });

  test('returns 422 when rememberMe is a number 1', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ ...VALID_USER, rememberMe: 1 });

    expect(res.status).toBe(422);
    expect(res.body).not.toHaveProperty('token');
  });

  test('returns 422 when rememberMe is null', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ ...VALID_USER, rememberMe: null });

    expect(res.status).toBe(422);
    expect(res.body).not.toHaveProperty('token');
  });

  test('returns 422 when username is missing', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ password: VALID_USER.password, rememberMe: false });

    expect(res.status).toBe(422);
    expect(res.body).not.toHaveProperty('token');
  });

  test('returns 422 when password is missing', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ username: VALID_USER.username, rememberMe: false });

    expect(res.status).toBe(422);
    expect(res.body).not.toHaveProperty('token');
  });
});

// ---------------------------------------------------------------------------
// AC-7: failure paths return no token
// ---------------------------------------------------------------------------
describe('POST /auth/login — failure paths (AC-7)', () => {
  test('returns 401 for wrong password; no token issued (rememberMe: false)', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ username: VALID_USER.username, password: 'wrong', rememberMe: false });

    expect(res.status).toBe(401);
    expect(res.body).not.toHaveProperty('token');
  });

  test('returns 401 for wrong password; no token issued (rememberMe: true)', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ username: VALID_USER.username, password: 'wrong', rememberMe: true });

    expect(res.status).toBe(401);
    expect(res.body).not.toHaveProperty('token');
  });

  test('returns 401 for unknown user; no token issued', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ username: 'nobody@example.com', password: 'x', rememberMe: false });

    expect(res.status).toBe(401);
    expect(res.body).not.toHaveProperty('token');
  });

  test('returns 403 for locked account; no token issued (rememberMe: true)', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ ...LOCKED_USER, rememberMe: true });

    expect(res.status).toBe(403);
    expect(res.body).not.toHaveProperty('token');
  });

  test('returns 403 for locked account; no token issued (rememberMe: false)', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ ...LOCKED_USER, rememberMe: false });

    expect(res.status).toBe(403);
    expect(res.body).not.toHaveProperty('token');
  });
});

// ---------------------------------------------------------------------------
// AC-2: session token when rememberMe is false
// ---------------------------------------------------------------------------
describe('POST /auth/login — session token (AC-2)', () => {
  test('returns 200 with a token and expiresAt: null when rememberMe is false', async () => {
    const before = Math.floor(Date.now() / 1000);
    const res = await request(app)
      .post('/auth/login')
      .send({ ...VALID_USER, rememberMe: false });
    const after = Math.floor(Date.now() / 1000);

    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.expiresAt).toBeNull();

    // Verify the token is a valid JWT signed with our secret.
    const decoded = decodeToken(res.body.token);
    expect(decoded.sub).toBe(VALID_USER.username);

    // exp should be iat + SESSION_TTL_SECONDS (not 30 days).
    expect(decoded.exp - decoded.iat).toBe(SESSION_TTL_SECONDS);

    // exp must NOT be 30 days out.
    expect(decoded.exp - decoded.iat).not.toBe(REMEMBER_ME_TTL_SECONDS);

    // Sanity: iat is within the test window.
    expect(decoded.iat).toBeGreaterThanOrEqual(before);
    expect(decoded.iat).toBeLessThanOrEqual(after);
  });
});

// ---------------------------------------------------------------------------
// AC-3: 30-day token when rememberMe is true (±60 s tolerance)
// ---------------------------------------------------------------------------
describe('POST /auth/login — 30-day token (AC-3)', () => {
  test('returns 200 with a token and ISO expiresAt ~30 days out when rememberMe is true', async () => {
    const before = Math.floor(Date.now() / 1000);
    const res = await request(app)
      .post('/auth/login')
      .send({ ...VALID_USER, rememberMe: true });
    const after = Math.floor(Date.now() / 1000);

    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe('string');
    expect(typeof res.body.expiresAt).toBe('string');

    // expiresAt must be a valid ISO-8601 timestamp.
    const expiresAtMs = Date.parse(res.body.expiresAt);
    expect(Number.isNaN(expiresAtMs)).toBe(false);

    const decoded = decodeToken(res.body.token);
    expect(decoded.sub).toBe(VALID_USER.username);

    // exp = iat + 2592000 ±60 s  (AC-3 tolerance).
    const actualTtl = decoded.exp - decoded.iat;
    expect(actualTtl).toBeGreaterThanOrEqual(REMEMBER_ME_TTL_SECONDS - CLOCK_SKEW_TOLERANCE_S);
    expect(actualTtl).toBeLessThanOrEqual(REMEMBER_ME_TTL_SECONDS + CLOCK_SKEW_TOLERANCE_S);

    // expiresAt must match the exp claim within tolerance.
    const expFromClaim = decoded.exp * 1000;
    expect(Math.abs(expiresAtMs - expFromClaim)).toBeLessThanOrEqual(CLOCK_SKEW_TOLERANCE_S * 1000);

    // iat is within the test window.
    expect(decoded.iat).toBeGreaterThanOrEqual(before);
    expect(decoded.iat).toBeLessThanOrEqual(after);
  });
});

// ---------------------------------------------------------------------------
// AC-5: each login issues a fresh token; re-login with rememberMe: false
//        after a rememberMe: true login gives a short-lived token.
// ---------------------------------------------------------------------------
describe('POST /auth/login — fresh token on every login (AC-5)', () => {
  test('re-login with rememberMe: false after rememberMe: true gives a session-scoped token', async () => {
    // First login — remember me.
    const res1 = await request(app)
      .post('/auth/login')
      .send({ ...VALID_USER, rememberMe: true });
    expect(res1.status).toBe(200);
    const decoded1 = decodeToken(res1.body.token);
    expect(decoded1.exp - decoded1.iat).toBe(REMEMBER_ME_TTL_SECONDS);

    // Second login — do NOT remember me.
    const res2 = await request(app)
      .post('/auth/login')
      .send({ ...VALID_USER, rememberMe: false });
    expect(res2.status).toBe(200);
    const decoded2 = decodeToken(res2.body.token);

    // New token must be session-scoped, not 30 days.
    expect(decoded2.exp - decoded2.iat).toBe(SESSION_TTL_SECONDS);
    expect(decoded2.exp - decoded2.iat).not.toBe(REMEMBER_ME_TTL_SECONDS);

    // Tokens must be distinct (fresh issuance).
    expect(res2.body.token).not.toBe(res1.body.token);
  });

  test('re-login with rememberMe: true after rememberMe: false gives a 30-day token', async () => {
    const res1 = await request(app)
      .post('/auth/login')
      .send({ ...VALID_USER, rememberMe: false });
    expect(res1.status).toBe(200);

    const res2 = await request(app)
      .post('/auth/login')
      .send({ ...VALID_USER, rememberMe: true });
    expect(res2.status).toBe(200);
    const decoded2 = decodeToken(res2.body.token);

    expect(decoded2.exp - decoded2.iat).toBe(REMEMBER_ME_TTL_SECONDS);
    expect(res2.body.token).not.toBe(res1.body.token);
  });
});

// ---------------------------------------------------------------------------
// AC-4 (extra): server ignores any X- headers or cookies — rememberMe field only
// ---------------------------------------------------------------------------
describe('POST /auth/login — rememberMe is sole source of truth (AC-4)', () => {
  test('X-Remember-Me header is ignored; rememberMe: false in body gives session token', async () => {
    const res = await request(app)
      .post('/auth/login')
      .set('X-Remember-Me', 'true')
      .send({ ...VALID_USER, rememberMe: false });

    expect(res.status).toBe(200);
    const decoded = decodeToken(res.body.token);
    // Must be session-scoped despite the header.
    expect(decoded.exp - decoded.iat).toBe(SESSION_TTL_SECONDS);
  });

  test('Cookie header is ignored; rememberMe: true in body gives 30-day token', async () => {
    const res = await request(app)
      .post('/auth/login')
      .set('Cookie', 'rememberMe=false')
      .send({ ...VALID_USER, rememberMe: true });

    expect(res.status).toBe(200);
    const decoded = decodeToken(res.body.token);
    expect(decoded.exp - decoded.iat).toBe(REMEMBER_ME_TTL_SECONDS);
  });
});
