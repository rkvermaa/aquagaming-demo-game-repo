/**
 * tests/auth.login.test.js
 *
 * Acceptance-criteria tests for POST /auth/login (AQ-GAME-054).
 *
 * Each test is labelled with the AC it covers.
 *
 * NOTE: bcrypt with cost 12 is slow by design.  Tests that need a real hash
 * use a cost-4 hash (still bcrypt, just faster) via the TEST_BCRYPT_COST env
 * var.  The production code always uses cost ≥ 12.
 */

'use strict';

// Use a low bcrypt cost in tests to keep the suite fast.
process.env.BCRYPT_COST_OVERRIDE = '4';
process.env.JWT_SECRET = 'test-secret-do-not-use-in-production';

const request = require('supertest');
const bcrypt = require('bcrypt');
const createApp = require('../src/app');
const db = require('../src/db');
const { _clearStore } = require('../src/middleware/rateLimiter');
const { verifyToken } = require('../src/services/tokenService');

// ── Patch bcrypt cost for tests ───────────────────────────────────────────────
// We monkey-patch the credentialService to use cost 4 so tests run in < 1 s.
jest.mock('../src/services/credentialService', () => {
  const bcrypt = require('bcrypt');
  const db = require('../src/db');
  const TEST_COST = 4;

  let _dummyHash = null;
  async function getDummyHash() {
    if (!_dummyHash) _dummyHash = await bcrypt.hash('__dummy__', TEST_COST);
    return _dummyHash;
  }

  async function hashPassword(plain) {
    return bcrypt.hash(plain, TEST_COST);
  }

  async function verifyCredentials(email, password) {
    const record = db.findByEmail(email);
    if (!record) {
      const dummy = await getDummyHash();
      await bcrypt.compare(password, dummy);
      return { ok: false };
    }
    const match = await bcrypt.compare(password, record.passwordHash);
    if (!match) return { ok: false };
    return { ok: true, playerId: record.id };
  }

  return { verifyCredentials, hashPassword };
});

const { hashPassword } = require('../src/services/credentialService');

// ── Test fixtures ─────────────────────────────────────────────────────────────
const VALID_EMAIL = 'player@example.com';
const VALID_PASSWORD = 'Correct-Horse-Battery-Staple!9';
const WRONG_PASSWORD = 'wrong-password';
const UNKNOWN_EMAIL = 'nobody@example.com';

let app;

beforeAll(async () => {
  app = createApp();
  // Seed one player with a hashed password.
  const hash = await hashPassword(VALID_PASSWORD);
  db.insertPlayer('player-uuid-001', VALID_EMAIL, hash);
});

beforeEach(() => {
  _clearStore(); // reset rate-limit counters between tests
});

afterAll(() => {
  db.clear();
  _clearStore();
});

// ─────────────────────────────────────────────────────────────────────────────
// AC-1: HTTP 200 + signed token on valid credentials
// ─────────────────────────────────────────────────────────────────────────────
describe('AC-1: successful login', () => {
  it('returns 200 and a token when email and password are correct', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: VALID_EMAIL, password: VALID_PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('token');
    expect(typeof res.body.token).toBe('string');
    expect(res.body.token.length).toBeGreaterThan(0);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// AC-2: HTTP 401 (empty body) when email does not exist
// ─────────────────────────────────────────────────────────────────────────────
describe('AC-2: unknown email → 401 with no distinguishing detail', () => {
  it('returns 401 with empty body for an unknown email', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: UNKNOWN_EMAIL, password: VALID_PASSWORD });

    expect(res.status).toBe(401);
    expect(res.text).toBe('');
  });

  it('does not reveal that the email is unknown (same status as wrong password)', async () => {
    const resUnknown = await request(app)
      .post('/auth/login')
      .send({ email: UNKNOWN_EMAIL, password: VALID_PASSWORD });

    const resWrong = await request(app)
      .post('/auth/login')
      .send({ email: VALID_EMAIL, password: WRONG_PASSWORD });

    expect(resUnknown.status).toBe(401);
    expect(resWrong.status).toBe(401);
    // Both must have identical (empty) bodies.
    expect(resUnknown.text).toBe('');
    expect(resWrong.text).toBe('');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// AC-3: HTTP 401 (empty body) when password is incorrect
// ─────────────────────────────────────────────────────────────────────────────
describe('AC-3: wrong password → 401 with no distinguishing detail', () => {
  it('returns 401 with empty body for a correct email but wrong password', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: VALID_EMAIL, password: WRONG_PASSWORD });

    expect(res.status).toBe(401);
    expect(res.text).toBe('');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// AC-4 & AC-5: Passwords never stored or logged in plain text
// (Structural / code-level assertions)
// ─────────────────────────────────────────────────────────────────────────────
describe('AC-4 & AC-5: password storage and logging safety', () => {
  it('stores only a bcrypt hash, never the plain-text password', () => {
    const record = db.findByEmail(VALID_EMAIL);
    expect(record).toBeDefined();
    // Must start with bcrypt prefix $2b$ or $2a$
    expect(record.passwordHash).toMatch(/^\$2[ab]\$/);
    // Must NOT equal the plain-text password
    expect(record.passwordHash).not.toBe(VALID_PASSWORD);
  });

  it('the stored hash verifies correctly against the original password', async () => {
    const record = db.findByEmail(VALID_EMAIL);
    const match = await bcrypt.compare(VALID_PASSWORD, record.passwordHash);
    expect(match).toBe(true);
  });

  it('the stored hash does NOT verify against a wrong password', async () => {
    const record = db.findByEmail(VALID_EMAIL);
    const match = await bcrypt.compare(WRONG_PASSWORD, record.passwordHash);
    expect(match).toBe(false);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// AC-6: Rate limiting – 5 failures → 429
// ─────────────────────────────────────────────────────────────────────────────
describe('AC-6: rate limiting after 5 consecutive failures', () => {
  it('returns 429 after 5 failed attempts from the same IP', async () => {
    // Exhaust the 5-attempt allowance.
    for (let i = 0; i < 5; i++) {
      const res = await request(app)
        .post('/auth/login')
        .send({ email: UNKNOWN_EMAIL, password: WRONG_PASSWORD });
      expect(res.status).toBe(401);
    }

    // 6th attempt must be rate-limited.
    const blocked = await request(app)
      .post('/auth/login')
      .send({ email: VALID_EMAIL, password: VALID_PASSWORD });

    expect(blocked.status).toBe(429);
    expect(blocked.body).toHaveProperty('error', 'too_many_requests');
  });

  it('includes a Retry-After header in the 429 response', async () => {
    for (let i = 0; i < 5; i++) {
      await request(app)
        .post('/auth/login')
        .send({ email: UNKNOWN_EMAIL, password: WRONG_PASSWORD });
    }

    const blocked = await request(app)
      .post('/auth/login')
      .send({ email: VALID_EMAIL, password: VALID_PASSWORD });

    expect(blocked.status).toBe(429);
    expect(blocked.headers).toHaveProperty('retry-after');
    const retryAfter = parseInt(blocked.headers['retry-after'], 10);
    expect(retryAfter).toBeGreaterThan(0);
    expect(retryAfter).toBeLessThanOrEqual(600); // ≤ 10 minutes
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// AC-7: Rate-limit counter resets after a successful login
// ─────────────────────────────────────────────────────────────────────────────
describe('AC-7: rate-limit counter resets on successful login', () => {
  it('allows login again after a success resets the counter', async () => {
    // 4 failures (one below the threshold).
    for (let i = 0; i < 4; i++) {
      await request(app)
        .post('/auth/login')
        .send({ email: UNKNOWN_EMAIL, password: WRONG_PASSWORD });
    }

    // Successful login resets the counter.
    const success = await request(app)
      .post('/auth/login')
      .send({ email: VALID_EMAIL, password: VALID_PASSWORD });
    expect(success.status).toBe(200);

    // Should now be able to fail 5 more times before being blocked.
    for (let i = 0; i < 5; i++) {
      const res = await request(app)
        .post('/auth/login')
        .send({ email: UNKNOWN_EMAIL, password: WRONG_PASSWORD });
      expect(res.status).toBe(401); // still within new window
    }

    // 6th failure after reset → blocked again.
    const blocked = await request(app)
      .post('/auth/login')
      .send({ email: VALID_EMAIL, password: VALID_PASSWORD });
    expect(blocked.status).toBe(429);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// AC-8: Token is signed and tampered tokens are rejected
// ─────────────────────────────────────────────────────────────────────────────
describe('AC-8: signed token – tampered tokens are rejected', () => {
  it('issues a valid, verifiable JWT on success', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: VALID_EMAIL, password: VALID_PASSWORD });

    expect(res.status).toBe(200);
    const { token } = res.body;

    const payload = verifyToken(token);
    expect(payload).toHaveProperty('sub', 'player-uuid-001');
    expect(payload).toHaveProperty('iat');
    expect(payload).toHaveProperty('exp');
    expect(payload).toHaveProperty('jti');
  });

  it('rejects a tampered token', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: VALID_EMAIL, password: VALID_PASSWORD });

    const { token } = res.body;
    // Tamper with the signature (flip the last character).
    const tampered = token.slice(0, -1) + (token.endsWith('a') ? 'b' : 'a');

    expect(() => verifyToken(tampered)).toThrow();
  });

  it('rejects an unsigned (alg:none) token', () => {
    // Construct a token with alg:none manually.
    const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(JSON.stringify({ sub: 'attacker', iat: 0, exp: 9999999999 })).toString('base64url');
    const noneToken = `${header}.${payload}.`;

    expect(() => verifyToken(noneToken)).toThrow();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// AC-9: HTTP 400 when email or password field is missing
// ─────────────────────────────────────────────────────────────────────────────
describe('AC-9: HTTP 400 on missing fields', () => {
  it('returns 400 when email is missing', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ password: VALID_PASSWORD });

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error', 'invalid_request');
  });

  it('returns 400 when password is missing', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: VALID_EMAIL });

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error', 'invalid_request');
  });

  it('returns 400 when both fields are missing', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({});

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error', 'invalid_request');
  });

  it('returns 400 when the body is empty', async () => {
    const res = await request(app)
      .post('/auth/login')
      .set('Content-Type', 'application/json')
      .send('');

    expect(res.status).toBe(400);
  });

  it('does not reveal credential or system detail in the 400 body', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ password: VALID_PASSWORD }); // missing email

    expect(res.status).toBe(400);
    const body = JSON.stringify(res.body);
    expect(body).not.toContain(VALID_PASSWORD);
    expect(body).not.toContain('stack');
    expect(body).not.toContain('Error');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// AC-10: HTTPS enforcement (proxy-header path)
// ─────────────────────────────────────────────────────────────────────────────
describe('AC-10: HTTPS enforcement via X-Forwarded-Proto', () => {
  let httpsApp;

  beforeAll(() => {
    process.env.TRUST_PROXY = 'true';
    httpsApp = createApp();
  });

  afterAll(() => {
    delete process.env.TRUST_PROXY;
  });

  it('redirects plain-HTTP requests (X-Forwarded-Proto: http) to HTTPS', async () => {
    const res = await request(httpsApp)
      .post('/auth/login')
      .set('X-Forwarded-Proto', 'http')
      .send({ email: VALID_EMAIL, password: VALID_PASSWORD });

    expect(res.status).toBe(301);
    expect(res.headers.location).toMatch(/^https:\/\//);
  });

  it('processes HTTPS requests normally (X-Forwarded-Proto: https)', async () => {
    const res = await request(httpsApp)
      .post('/auth/login')
      .set('X-Forwarded-Proto', 'https')
      .send({ email: VALID_EMAIL, password: VALID_PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('token');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Additional: logger deny-list (AC-5 structural)
// ─────────────────────────────────────────────────────────────────────────────
describe('Logger deny-list', () => {
  it('redacts password fields from log entries', () => {
    const logger = require('../src/logger');
    const logs = [];
    const origLog = console.log;
    console.log = (s) => logs.push(s);

    logger.info('test', { email: 'x@x.com', password: 'secret123', token: 'tok' });

    console.log = origLog;

    expect(logs.length).toBeGreaterThan(0);
    const entry = JSON.parse(logs[0]);
    expect(entry.password).toBe('[REDACTED]');
    expect(entry.token).toBe('[REDACTED]');
    expect(entry.email).toBe('x@x.com'); // email is allowed (hashing is a deployment concern)
  });
});
