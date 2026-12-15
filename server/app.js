const fs = require('fs');
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const cookieParser = require('cookie-parser');
const env = require('./config/env');
const routes = require('./routes');
const { sanitize } = require('./middleware/sanitize');
const { apiLimiter } = require('./middleware/rateLimit');
const { requireAuth } = require('./middleware/auth');
const { notFoundHandler, errorHandler } = require('./middleware/error');
const { UPLOAD_ROOT } = require('./services/storage');

const CLIENT_DIST = path.join(__dirname, '..', 'client', 'dist');
const INLINE_EXT = new Set(['.webp', '.jpg', '.jpeg', '.png', '.gif', '.mp4', '.webm', '.mov', '.m4a', '.mp3', '.ogg', '.wav', '.aac', '.pdf']);

function createApp() {
  const app = express();
  app.disable('x-powered-by');
  if (env.TRUST_PROXY) app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: env.isProd
        ? {
            directives: {
              defaultSrc: ["'self'"],
              scriptSrc: ["'self'"],
              styleSrc: ["'self'", "'unsafe-inline'"],
              imgSrc: ["'self'", 'data:', 'blob:', 'https://res.cloudinary.com'],
              mediaSrc: ["'self'", 'blob:', 'https://res.cloudinary.com'],
              connectSrc: ["'self'", 'ws:', 'wss:'],
              fontSrc: ["'self'", 'data:'],
              objectSrc: ["'none'"],
              frameAncestors: ["'none'"],
            },
          }
        : false,
      crossOriginEmbedderPolicy: false,
    })
  );
  app.use(cors({ origin: env.CLIENT_URLS, credentials: true }));
  app.use(compression());
  app.use(express.json({ limit: '200kb' }));
  app.use(express.urlencoded({ extended: false, limit: '200kb' }));
  app.use(cookieParser());
  app.use(sanitize);

  app.get('/api/health', (req, res) => res.json({ ok: true, time: new Date().toISOString() }));
  app.use('/api', apiLimiter, routes);
  app.use('/api', notFoundHandler);

  // Uploaded files are only available to logged-in users. File names are random UUIDs.
  app.use(
    '/uploads',
    requireAuth,
    express.static(UPLOAD_ROOT, {
      maxAge: '7d',
      setHeaders(res, filePath) {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'private, max-age=604800');
        if (!INLINE_EXT.has(path.extname(filePath).toLowerCase())) res.setHeader('Content-Disposition', 'attachment');
      },
    })
  );

  // Production: serve the built React app from the same origin
  if (fs.existsSync(path.join(CLIENT_DIST, 'index.html'))) {
    app.use(express.static(CLIENT_DIST, { index: false, maxAge: '1h' }));
    app.get(/^\/(?!api|uploads|socket\.io).*/, (req, res) => res.sendFile(path.join(CLIENT_DIST, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
