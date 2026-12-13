import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { config } from './config/env.js';
import { httpLogger } from './logger/logger.js';
import { checkupRouter } from './routes/checkup.js';
import { authRouter } from './routes/auth.js';
import { sessionRouter } from './routes/session.js';
import { totpRouter } from './routes/totp.js';
import { consentsRouter } from './routes/consents.js';
import { privateApiRouter } from './routes/privateApi.js';
import { authenticate } from './middleware/auth.js';
import { csrfProtection } from './middleware/csrf.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const app = express();

// Trust first reverse proxy (Render, Cloudflare, etc.) for accurate client IP & HTTPS detection
app.set('trust proxy', 1);

// Security headers (SECURITY S-33, S-50)
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", 'https://fonts.googleapis.com'],
        imgSrc: ["'self'", 'data:', config.S3_ENDPOINT],
        connectSrc: ["'self'", config.WEB_ORIGIN],
        fontSrc: ["'self'", 'https:', 'data:'],
        formAction: ["'self'"],
        // S-33: frame-ancestors must be 'none' (not 'self') to block all clickjacking
        frameAncestors: ["'none'"],
        baseUri: ["'self'"],
        objectSrc: ["'none'"]
      }
    },
    // S-50: HSTS must be 2 years (63072000 s) with preload for preload-list submission
    hsts: {
      maxAge: 63072000,
      includeSubDomains: true,
      preload: true
    },
    crossOriginEmbedderPolicy: false
  })
);

// Restrict sensitive browser features (PRD Section 6)
app.use((_req, res, next) => {
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
  next();
});

// CORS configuration
app.use(
  cors({
    origin: config.WEB_ORIGIN,
    credentials: true
  })
);

// JSON body parser with 1MB ceiling (SECURITY S-33)
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

// Request logging
app.use(httpLogger);

// Authentication resolution & CSRF protection (SECURITY S-12, S-17)
app.use(authenticate);
app.use(csrfProtection);

// 1. System Health & Diagnostics Checkup routes (/healthz, /readyz, /checkup)
app.use(checkupRouter);

// 2. Authentication & Session routes
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/session', sessionRouter);
app.use('/api/v1/totp', totpRouter);
app.use('/api/v1/consents', consentsRouter);

// 3. User & Private API Feature routes (Workouts, Injuries, Check-Ins, Rehab, Photos, Settings)
app.use(privateApiRouter);

// 4. Serve frontend static assets in production if built (e.g. single-container full-stack deployment)
const webDistPath = path.resolve(__dirname, '../../web/dist');
if (config.NODE_ENV === 'production' && fs.existsSync(webDistPath)) {
  app.use(express.static(webDistPath));
  app.get('*', (req, res, next) => {
    if (
      req.path.startsWith('/api') ||
      req.path === '/healthz' ||
      req.path === '/readyz' ||
      req.path === '/checkup'
    ) {
      return next();
    }
    res.sendFile(path.join(webDistPath, 'index.html'));
  });
}

// 404 handler returning standard error format
app.use((_req, res) => {
  res.status(404).json({
    code: 'NOT_FOUND',
    message: 'The requested resource was not found'
  });
});

// Centralized error handler returning standard format (never leaks stack traces in production)
app.use((err, _req, res, _next) => {
  const isProd = config.NODE_ENV === 'production';
  const status = err.status || 500;

  res.status(status).json({
    code: err.code || 'INTERNAL_ERROR',
    message: isProd && status === 500 ? 'An unexpected internal error occurred' : err.message,
    ...(isProd ? {} : { details: err.details || err.stack })
  });
});
