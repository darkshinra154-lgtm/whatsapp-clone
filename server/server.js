const http = require('http');
const os = require('os');
const env = require('./config/env');
const { connectDB } = require('./config/db');
const { createApp } = require('./app');
const { initSocket } = require('./sockets');
const { startStatusCleanup } = require('./services/status.service');
const { User } = require('./models');

async function start() {
  await connectDB();
  // Nobody is online right after a restart
  await User.updateMany({ isOnline: true }, { isOnline: false, lastSeen: new Date() });

  const app = createApp();
  const server = http.createServer(app);
  initSocket(server);
  startStatusCleanup();

  server.listen(env.PORT, () => {
    console.log(`🚀 Chatly API running on http://localhost:${env.PORT}  (${env.NODE_ENV})`);
    for (const list of Object.values(os.networkInterfaces())) {
      for (const ni of list || []) if (ni.family === 'IPv4' && !ni.internal) console.log(`   LAN: http://${ni.address}:${env.PORT}`);
    }
    console.log(`   Storage: ${env.useCloudinary ? 'Cloudinary' : 'local disk (server/uploads)'} · Email: ${env.useSmtp ? 'SMTP' : 'console (dev)'} · TURN: ${env.TURN_URLS.length ? 'configured' : 'not configured'}`);
  });

  const shutdown = () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 3000).unref();
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('❌ Failed to start server:', err.message);
  if (/ECONNREFUSED|querySrv|Server selection/i.test(err.message)) {
    console.error('   → Is MongoDB running? Check MONGODB_URI in server/.env (see README "Database setup").');
  }
  process.exit(1);
});
