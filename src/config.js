'use strict';

/**
 * Central configuration — all secrets come from environment variables.
 * Defaults are safe for local development only; production MUST override them.
 */
const config = {
  // JWT
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-change-me-in-production-must-be-256-bits',
  jwtIssuer: process.env.JWT_ISSUER || 'aztech-demo',
  jwtExpirySeconds: parseInt(process.env.JWT_EXPIRY_SECONDS || '3600', 10),

  // Audit HMAC key for email hashing (GDPR: no plain email in logs)
  auditHmacKey: process.env.AUDIT_HMAC_KEY || 'dev-audit-hmac-key-change-in-production',

  // Rate limiting
  rateLimitWindowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || String(10 * 60 * 1000), 10), // 10 min
  rateLimitMaxFailures: parseInt(process.env.RATE_LIMIT_MAX_FAILURES || '5', 10),

  // Argon2id parameters (OWASP recommended minimums)
  argon2MemoryCost: parseInt(process.env.ARGON2_MEMORY_COST || '65536', 10), // 64 MiB
  argon2TimeCost: parseInt(process.env.ARGON2_TIME_COST || '3', 10),
  argon2Parallelism: parseInt(process.env.ARGON2_PARALLELISM || '4', 10),

  // Trusted proxy CIDRs for X-Forwarded-For extraction
  trustedProxyCidrs: (process.env.TRUSTED_PROXY_CIDRS || '127.0.0.1,::1').split(',').map(s => s.trim()),

  // Server
  port: parseInt(process.env.PORT || '3000', 10),
};

module.exports = config;
