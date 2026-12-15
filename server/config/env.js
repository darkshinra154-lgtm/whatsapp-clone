const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });

const list = (v, fallback) => (v || fallback).split(',').map((s) => s.trim()).filter(Boolean);

const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT) || 5000,
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/chatly',
  JWT_SECRET: process.env.JWT_SECRET,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  CLIENT_URLS: list(process.env.CLIENT_URL, 'http://localhost:5173'),
  COOKIE_SAMESITE: process.env.COOKIE_SAMESITE || 'lax',
  TRUST_PROXY: process.env.TRUST_PROXY === 'true',

  CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME,
  CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY,
  CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET,

  SMTP_HOST: process.env.SMTP_HOST,
  SMTP_PORT: Number(process.env.SMTP_PORT) || 587,
  SMTP_USER: process.env.SMTP_USER,
  SMTP_PASS: process.env.SMTP_PASS,
  MAIL_FROM: process.env.MAIL_FROM || 'Chatly <no-reply@chatly.local>',

  STUN_URLS: list(process.env.STUN_URLS, 'stun:stun.l.google.com:19302,stun:stun1.l.google.com:19302'),
  TURN_URLS: list(process.env.TURN_URLS, ''),
  TURN_USERNAME: process.env.TURN_USERNAME || '',
  TURN_CREDENTIAL: process.env.TURN_CREDENTIAL || '',
};

env.isProd = env.NODE_ENV === 'production';
env.isTest = env.NODE_ENV === 'test';
env.isDev = !env.isProd && !env.isTest;
env.useCloudinary = Boolean(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET);
env.useSmtp = Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);

if (!env.JWT_SECRET || env.JWT_SECRET.length < 32) {
  if (env.isProd) throw new Error('JWT_SECRET must be set (at least 32 characters) in production');
  if (!env.isTest) console.warn('⚠  JWT_SECRET is missing or short – using an insecure development secret. Set it in server/.env');
  env.JWT_SECRET = env.JWT_SECRET || 'dev-only-insecure-secret-please-change-me-0123456789';
}

module.exports = env;
