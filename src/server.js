'use strict';

const { createApp } = require('./app');
const { seedUser } = require('./userRepository');
const config = require('./config');
const { randomUUID } = require('crypto');

async function main() {
  // Seed a demo user for local development.
  // In production, users are created via a registration flow.
  await seedUser(randomUUID(), 'player@example.com', 'Password123!');

  const app = createApp();
  app.listen(config.port, () => {
    process.stdout.write(
      JSON.stringify({ event: 'SERVER_START', port: config.port, timestamp: new Date().toISOString() }) + '\n'
    );
  });
}

main().catch(err => {
  process.stderr.write(JSON.stringify({ event: 'SERVER_START_ERROR', message: err.message }) + '\n');
  process.exit(1);
});
