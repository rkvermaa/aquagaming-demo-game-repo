'use strict';

/**
 * Integration tests for POST /auth/login
 *
 * Covers every signed-off acceptance criterion (AQ-GAME-052 v2).
 */

const request = require('supertest');
const jwt = require('jsonwebtoken');
const { createApp } = require('../src/app');
const { seedUser, _clearAll } = require('../src/userRepository');
const { rateLimiter } = require('../src/rateLimiter');
const { randomUUID } = require('crypto');

// Use a deterministic secret for tests
process.env.JWT_SECRET = 'test-secret-that-is-at-least-256-bits-long-for-hs256-compliance';
process.env.JWT_EXPIRY_SECONDS = '3600';
process.env.AUDIT_HMAC_KEY = 'test-audit-hmac-key';

const config = require('../src/config');

let app;
const TEST_USER_ID = randomUUID();
const TEST_EMAIL = 'player@example.com';
const TEST_PASSWORD = 'CorrectPassword123!';
const WRONG_PASSWORD = 'WrongPassword999!';
const UNKNOWN_EMAIL = 'nobody@example.com';

beforeAll(async () => {
  // Seed one registered user
  await seedUser(TEST_USER_ID, TEST_EMAIL, TEST_PASSWORD);
  app = createApp();
}, 30000); // Argon2id hashing takes a moment

beforeEach(() => {
  // Reset rate-limiter state between tests
  rateLimiter._reset('::ffff:127.0.0.1');
  rateLimiter._reset('127.0.0.1');
  rateLimiter._reset('::1');
  rateLimiter._reset('1.2.3.4');
});

afterAll(() => {
  _clearAll();
});

// ─────────────────────────────────────────────────────────────────────────────
// AC1 — HTTP 200 + signed token on valid credentials
// ─────────────────────────────────────────────────────────────────────────────
describe('AC1 — successful login', () => {
  test('returns HTTP 200 with token and expiresAt', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: TEST_EMAIL, password: TEST_PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('token');
    expect(res.body).toHaveProperty('expiresAt');
  });

  test('token is a valid signed JWT', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: TEST_EMAIL, password: TEST_PASSWORD });

    const decoded = jwt.verify(res.body.token, config.jwtSecret, {
      algorithms: ['HS256'],
      issuer: config.jwtIssuer,
    });
    expect(decoded.sub).toBe(TEST_USER_ID);
    expect(decoded.iss).toBe('aztech-demo');
    expect(decoded.exp).toBeGreaterThan(Math.floor(Date.now() / 1000));
    expect(decoded.jti).toBeTruthy();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// AC2 — HTTP 401 on unknown email
// ─────────────────────────────────────────────────────────────────────────────
describe('AC2 — unknown email returns 401', () => {
  test('returns HTTP 401', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: UNKNOWN_EMAIL, password: TEST_PASSWORD });

    expect(res.status).toBe(401);
  });

  test('response body is { error: "invalid_credentials" }', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: UNKNOWN_EMAIL, password: TEST_PASSWORD });

    expect(res.body).toEqual({ error: 'invalid_credentials' });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// AC3 — HTTP 401 on wrong password
// ─────────────────────────────────────────────────────────────────────────────
describe('AC3 — wrong password returns 401', () => {
  test('returns HTTP 401', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: TEST_EMAIL, password: WRONG_PASSWORD });

    expect(res.status).toBe(401);
  });

  test('response body is { error: "invalid_credentials" }', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: TEST_EMAIL, password: WRONG_PASSWORD });

    expect(res.body).toEqual({ error: 'invalid_credentials' });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// AC4 — 401 body is byte-for-byte identical regardless of failure reason
// ─────────────────────────────────────────────────────────────────────────────
describe('AC4 — identical 401 body for unknown email vs wrong password', () => {
  test('response text is identical', async () => {
    const [r1, r2] = await Promise.all([
      request(app).post('/auth/login').send({ email: UNKNOWN_EMAIL, password: TEST_PASSWORD }),
      request(app).post('/auth/login').send({ email: TEST_EMAIL, password: WRONG_PASSWORD }),
    ]);

    expect(r1.text).toBe(r2.text);
  });

  test('response byte-length is identical', async () => {
    const [r1, r2] = await Promise.all([
      request(app).post('/auth/login').send({ email: UNKNOWN_EMAIL, password: TEST_PASSWORD }),
      request(app).post('/auth/login').send({ email: TEST_EMAIL, password: WRONG_PASSWORD }),
    ]);

    expect(Buffer.byteLength(r1.text, 'utf8')).toBe(Buffer.byteLength(r2.text, 'utf8'));
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// AC5 — Passwords stored as slow hash (Argon2id); never plaintext
// ─────────────────────────────────────────────────────────────────────────────
describe('AC5 — password storage', () => {
  test('stored hash is an Argon2id encoded string (not plaintext)', async () => {
    const { findByEmail } = require('../src/userRepository');
    const user = findByEmail(TEST_EMAIL);
    expect(user).not.toBeNull();
    // Argon2id encoded strings start with $argon2id$
    expect(user.passwordHash).toMatch(/^\$argon2id\$/);
    expect(user.passwordHash).not.toBe(TEST_PASSWORD);
  });

  test('200 response body does not contain the password', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: TEST_EMAIL, password: TEST_PASSWORD });

    expect(res.text).not.toContain(TEST_PASSWORD);
  });

  test('401 response body does not contain the password', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: TEST_EMAIL, password: WRONG_PASSWORD });

    expect(res.text).not.toContain(WRONG_PASSWORD);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// AC6 — Token is signed; tampered payload is rejected
// ─────────────────────────────────────────────────────────────────────────────
describe('AC6 — JWT signature validation', () => {
  test('tampered payload is rejected by verify()', async () => {
    const { verify } = require('../src/tokenService');

    const res = await request(app)
      .post('/auth/login')
      .send({ email: TEST_EMAIL, password: TEST_PASSWORD });

    const [header, , sig] = res.body.token.split('.');
    // Replace payload with a tampered one (different sub)
    const tamperedPayload = Buffer.from(
      JSON.stringify({ sub: 'evil-user', iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600 })
    ).toString('base64url');
    const tamperedToken = `${header}.${tamperedPayload}.${sig}`;

    expect(verify(tamperedToken)).toBeNull();
  });

  test('valid token is accepted by verify()', async () => {
    const { verify } = require('../src/tokenService');

    const res = await request(app)
      .post('/auth/login')
      .send({ email: TEST_EMAIL, password: TEST_PASSWORD });

    const claims = verify(res.body.token);
    expect(claims).not.toBeNull();
    expect(claims.sub).toBe(TEST_USER_ID);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// AC7 — Token carries expiry; expired token is rejected
// ─────────────────────────────────────────────────────────────────────────────
describe('AC7 — token expiry', () => {
  test('token has an exp claim in the future', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: TEST_EMAIL, password: TEST_PASSWORD });

    const decoded = jwt.decode(res.body.token);
    expect(decoded.exp).toBeGreaterThan(Math.floor(Date.now() / 1000));
  });

  test('expired token is rejected by verify()', () => {
    const { verify } = require('../src/tokenService');

    // Manually craft an already-expired token
    const expiredToken = jwt.sign(
      { sub: TEST_USER_ID, iat: 1000, exp: 1001, jti: randomUUID(), iss: config.jwtIssuer },
      config.jwtSecret,
      { algorithm: 'HS256', noTimestamp: true }
    );

    expect(verify(expiredToken)).toBeNull();
  });

  test('expiresAt in response is a valid ISO 8601 UTC string', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: TEST_EMAIL, password: TEST_PASSWORD });

    expect(() => new Date(res.body.expiresAt)).not.toThrow();
    expect(new Date(res.body.expiresAt).toISOString()).toBe(res.body.expiresAt);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// AC8 — Rate limiting: 5 failures → 429
// ─────────────────────────────────────────────────────────────────────────────
describe('AC8 — rate limiting after 5 failures', () => {
  test('6th attempt from same IP returns 429', async () => {
    // Exhaust the 5 allowed failures
    for (let i = 0; i < 5; i++) {
      await request(app)
        .post('/auth/login')
        .send({ email: UNKNOWN_EMAIL, password: WRONG_PASSWORD });
    }

    const res = await request(app)
      .post('/auth/login')
      .send({ email: UNKNOWN_EMAIL, password: WRONG_PASSWORD });

    expect(res.status).toBe(429);
    expect(res.body).toEqual({ error: 'too_many_requests' });
  });

  test('429 is returned even with valid credentials after lockout', async () => {
    for (let i = 0; i < 5; i++) {
      await request(app)
        .post('/auth/login')
        .send({ email: UNKNOWN_EMAIL, password: WRONG_PASSWORD });
    }

    const res = await request(app)
      .post('/auth/login')
      .send({ email: TEST_EMAIL, password: TEST_PASSWORD });

    expect(res.status).toBe(429);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// AC9 — Rate-limit counter not reset by a correct password mid-lockout
// ─────────────────────────────────────────────────────────────────────────────
describe('AC9 — rate-limit counter not reset by successful login', () => {
  test('counter persists after a successful login attempt mid-lockout', async () => {
    // 4 failures
    for (let i = 0; i < 4; i++) {
      await request(app)
        .post('/auth/login')
        .send({ email: UNKNOWN_EMAIL, password: WRONG_PASSWORD });
    }

    // 1 success — should NOT reset the counter
    await request(app)
      .post('/auth/login')
      .send({ email: TEST_EMAIL, password: TEST_PASSWORD });

    // 5th failure — should trigger lockout (total failures = 5)
    await request(app)
      .post('/auth/login')
      .send({ email: UNKNOWN_EMAIL, password: WRONG_PASSWORD });

    // 6th attempt — should be rate-limited
    const res = await request(app)
      .post('/auth/login')
      .send({ email: UNKNOWN_EMAIL, password: WRONG_PASSWORD });

    expect(res.status).toBe(429);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// AC10 — Missing email or password → HTTP 400
// ─────────────────────────────────────────────────────────────────────────────
describe('AC10 — bad request validation', () => {
  test('missing email returns 400', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ password: TEST_PASSWORD });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'bad_request' });
  });

  test('missing password returns 400', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: TEST_EMAIL });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'bad_request' });
  });

  test('empty body returns 400', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({});

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'bad_request' });
  });

  test('invalid email format returns 400', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: 'not-an-email', password: TEST_PASSWORD });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'bad_request' });
  });

  test('empty password returns 400', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: TEST_EMAIL, password: '' });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'bad_request' });
  });

  test('400 does NOT increment the rate-limit counter', async () => {
    // Send 10 bad requests — should never trigger 429
    for (let i = 0; i < 10; i++) {
      const res = await request(app)
        .post('/auth/login')
        .send({ password: TEST_PASSWORD }); // missing email
      expect(res.status).toBe(400);
    }

    // A valid request should still succeed
    const res = await request(app)
      .post('/auth/login')
      .send({ email: TEST_EMAIL, password: TEST_PASSWORD });

    expect(res.status).toBe(200);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// AC11 — Audit log entries (structural check via stdout capture)
// ─────────────────────────────────────────────────────────────────────────────
describe('AC11 — audit logging', () => {
  let logLines;
  let originalWrite;

  beforeEach(() => {
    logLines = [];
    originalWrite = process.stdout.write.bind(process.stdout);
    process.stdout.write = (chunk, ...args) => {
      logLines.push(chunk.toString());
      return originalWrite(chunk, ...args);
    };
  });

  afterEach(() => {
    process.stdout.write = originalWrite;
  });

  function parseLastLog() {
    const jsonLines = logLines.filter(l => {
      try { JSON.parse(l.trim()); return true; } catch { return false; }
    });
    if (!jsonLines.length) return null;
    return JSON.parse(jsonLines[jsonLines.length - 1].trim());
  }

  test('LOGIN_SUCCESS entry has required fields and no password', async () => {
    await request(app)
      .post('/auth/login')
      .send({ email: TEST_EMAIL, password: TEST_PASSWORD });

    const entry = parseLastLog();
    expect(entry).not.toBeNull();
    expect(entry.event).toBe('LOGIN_SUCCESS');
    expect(entry.timestamp).toBeTruthy();
    expect(entry.ip).toBeTruthy();
    expect(entry.email_hash).toBeTruthy();
    expect(entry.outcome).toBeTruthy();
    // Forbidden fields
    expect(entry).not.toHaveProperty('password');
    expect(entry).not.toHaveProperty('passwordHash');
    expect(entry).not.toHaveProperty('token');
    // Must not contain the plaintext password
    expect(JSON.stringify(entry)).not.toContain(TEST_PASSWORD);
  });

  test('LOGIN_FAILURE entry has required fields and no password', async () => {
    await request(app)
      .post('/auth/login')
      .send({ email: TEST_EMAIL, password: WRONG_PASSWORD });

    const entry = parseLastLog();
    expect(entry).not.toBeNull();
    expect(entry.event).toBe('LOGIN_FAILURE');
    expect(entry).not.toHaveProperty('password');
    expect(JSON.stringify(entry)).not.toContain(WRONG_PASSWORD);
  });

  test('LOGIN_RATE_LIMITED entry is written on 429', async () => {
    for (let i = 0; i < 5; i++) {
      await request(app)
        .post('/auth/login')
        .send({ email: UNKNOWN_EMAIL, password: WRONG_PASSWORD });
    }
    logLines = []; // clear previous entries

    await request(app)
      .post('/auth/login')
      .send({ email: UNKNOWN_EMAIL, password: WRONG_PASSWORD });

    const entry = parseLastLog();
    expect(entry).not.toBeNull();
    expect(entry.event).toBe('LOGIN_RATE_LIMITED');
  });

  test('LOGIN_BAD_REQUEST entry is written on 400', async () => {
    await request(app)
      .post('/auth/login')
      .send({ password: TEST_PASSWORD });

    const entry = parseLastLog();
    expect(entry).not.toBeNull();
    expect(entry.event).toBe('LOGIN_BAD_REQUEST');
  });

  test('audit log stores email_hash not plaintext email', async () => {
    await request(app)
      .post('/auth/login')
      .send({ email: TEST_EMAIL, password: TEST_PASSWORD });

    const entry = parseLastLog();
    expect(entry).not.toBeNull();
    // email_hash should be a hex string, not the plaintext email
    expect(entry.email_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(entry)).not.toContain(TEST_EMAIL);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Additional security: no stack traces in responses
// ─────────────────────────────────────────────────────────────────────────────
describe('Security — no internal detail in responses', () => {
  test('401 response contains no stack trace', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: UNKNOWN_EMAIL, password: WRONG_PASSWORD });

    expect(res.text).not.toContain('Error:');
    expect(res.text).not.toContain('at ');
    expect(res.text).not.toContain('stack');
  });

  test('200 response contains no password hash', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: TEST_EMAIL, password: TEST_PASSWORD });

    expect(res.text).not.toContain('$argon2');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Rate-limiter unit tests
// ─────────────────────────────────────────────────────────────────────────────
describe('LoginRateLimiter unit tests', () => {
  const { LoginRateLimiter } = require('../src/rateLimiter');

  test('allows up to maxFailures attempts', () => {
    const rl = new LoginRateLimiter({ windowMs: 60000, maxFailures: 3 });
    expect(rl.check('1.2.3.4').allowed).toBe(true);
    rl.increment('1.2.3.4');
    rl.increment('1.2.3.4');
    rl.increment('1.2.3.4');
    expect(rl.check('1.2.3.4').allowed).toBe(false);
  });

  test('window expiry resets the counter', () => {
    const rl = new LoginRateLimiter({ windowMs: 1, maxFailures: 2 });
    rl.increment('1.2.3.4');
    rl.increment('1.2.3.4');
    expect(rl.check('1.2.3.4').allowed).toBe(false);

    // Advance time past the window by manipulating the internal store
    const entry = rl._store.get('1.2.3.4');
    entry.windowStart = Date.now() - 100; // expired

    expect(rl.check('1.2.3.4').allowed).toBe(true);
  });

  test('different IPs have independent counters', () => {
    const rl = new LoginRateLimiter({ windowMs: 60000, maxFailures: 2 });
    rl.increment('1.1.1.1');
    rl.increment('1.1.1.1');
    expect(rl.check('1.1.1.1').allowed).toBe(false);
    expect(rl.check('2.2.2.2').allowed).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Validator unit tests
// ─────────────────────────────────────────────────────────────────────────────
describe('validateLoginBody unit tests', () => {
  const { validateLoginBody } = require('../src/validator');

  test('valid body passes', () => {
    expect(validateLoginBody({ email: 'a@b.com', password: 'x' }).valid).toBe(true);
  });

  test('missing email fails', () => {
    expect(validateLoginBody({ password: 'x' }).valid).toBe(false);
  });

  test('missing password fails', () => {
    expect(validateLoginBody({ email: 'a@b.com' }).valid).toBe(false);
  });

  test('invalid email format fails', () => {
    expect(validateLoginBody({ email: 'notanemail', password: 'x' }).valid).toBe(false);
  });

  test('empty password fails', () => {
    expect(validateLoginBody({ email: 'a@b.com', password: '' }).valid).toBe(false);
  });

  test('null body fails', () => {
    expect(validateLoginBody(null).valid).toBe(false);
  });
});
