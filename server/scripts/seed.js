/**
 * Optional: creates demo accounts so you can try the app quickly.
 *   npm run seed                          → random password (printed at the end)
 *   npm run seed -- --password=MyPass123  → your own password (works from the root or the server folder)
 *   SEED_PASSWORD=MyPass123 npm run seed  → same, via environment variable
 * Running it again resets the demo accounts' password, so you can always log in.
 * No fake messages are created – chat with the accounts yourself.
 */
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { connectDB, disconnectDB } = require('../config/db');
const { User } = require('../models');

const arg = process.argv.find((a) => a.startsWith('--password='));
const password = (arg && arg.slice('--password='.length)) || process.env.SEED_PASSWORD || `Demo${crypto.randomInt(100000, 999999)}`;

const demo = [
  { name: 'Ali Khan', username: 'ali', email: 'ali@example.com', phone: '+923001110001' },
  { name: 'Sara Ahmed', username: 'sara', email: 'sara@example.com', phone: '+923001110002' },
  { name: 'Usman Tariq', username: 'usman', email: 'usman@example.com', phone: '+923001110003' },
];

(async () => {
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password) || password.length < 8) {
    console.error('Password must be 8+ characters with letters and numbers');
    process.exit(1);
  }
  await connectDB();
  const hash = await bcrypt.hash(password, 12);
  for (const u of demo) {
    const existing = await User.findOne({ $or: [{ email: u.email }, { username: u.username }, { phone: u.phone }] }).select('+tokenVersion');
    if (existing) {
      existing.passwordHash = hash;
      existing.tokenVersion = (existing.tokenVersion || 0) + 1; // old sessions are logged out
      await existing.save();
      console.log(`↻ ${existing.email} already existed – password reset`);
      continue;
    }
    await User.create({ ...u, passwordHash: hash });
    console.log(`✓ created ${u.email}`);
  }
  console.log('\n──────────────────────────────────────────────');
  console.log(' Demo accounts (log in with email or phone):');
  for (const u of demo) console.log(`   ${u.email.padEnd(20)} ${u.phone}`);
  console.log(`   Password: ${password}`);
  console.log('──────────────────────────────────────────────\n');
  await disconnectDB();
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
