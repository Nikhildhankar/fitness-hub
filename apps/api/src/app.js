import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { config } from './config/env.js';
import { httpLogger } from './logger/logger.js';
import healthRouter from './routes/health.js';
import { authRouter } from './routes/auth.js';
import { sessionRouter } from './routes/session.js';
import { totpRouter } from './routes/totp.js';
import { consentsRouter } from './routes/consents.js';
import exercisesRouter from './routes/exercises.js';
import mediaRouter from './routes/media.js';
import customExercisesRouter from './routes/custom-exercises.js';
import injuriesRouter from './routes/injuries.js';
import healthProfileRouter from './routes/health-profile.js';
import plansRouter from './routes/plans.js';
import programsRouter from './routes/programs.js';
import userProgramsRouter from './routes/user-programs.js';
import sessionsRouter from './routes/sessions.js';
import recordsRouter from './routes/records.js';
import meRouter from './routes/me.js';
import onboardingRouter from './routes/onboarding.js';
import checkInsRouter from './routes/check-ins.js';
import photosRouter from './routes/photos.js';
import accountRouter from './routes/account.js';
import remindersRouter from './routes/reminders.js';
import importsRouter from './routes/imports.js';
import coachContextRouter from './routes/coach-context.js';
import coachRouter from './routes/coach.js';
import adminRehabRouter from './routes/admin-rehab.js';
import rehabRouter from './routes/rehab.js';
import returnStagesRouter from './routes/return-stages.js';
import reportsRouter from './routes/reports.js';
import { authenticate } from './middleware/auth.js';
import { csrfProtection } from './middleware/csrf.js';
import { isFlagEnabled } from './config/flags.js';

export const app = express();

// Security headers (SECURITY S-33, S-50)
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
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

// Health check routes
app.use(healthRouter);

// Authentication & Session routes
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/session', sessionRouter);
app.use('/api/v1/totp', totpRouter);
app.use('/api/v1/consents', consentsRouter);
app.use('/api/v1/exercises', exercisesRouter);
app.use('/api/v1/media', mediaRouter);
app.use('/api/v1/custom-exercises', customExercisesRouter);
app.use('/api/v1/injuries', injuriesRouter);
app.use('/api/v1/health-profile', healthProfileRouter);
app.use('/api/v1/plans', plansRouter);
app.use('/api/v1/programs', programsRouter);
app.use('/api/v1/user-programs', userProgramsRouter);
app.use('/api/v1/sessions', sessionsRouter);
app.use('/api/v1/records', recordsRouter);
app.use('/api/v1/me/onboarding', onboardingRouter);
app.use('/me/onboarding', onboardingRouter);
app.use('/api/v1/me', meRouter);
app.use('/me', meRouter);
app.use('/api/v1/checkins', checkInsRouter);
app.use('/checkins', checkInsRouter);
app.use('/api/v1/check-ins', checkInsRouter);
app.use('/check-ins', checkInsRouter);
app.use('/api/v1/readiness', (req, res, next) => {
  req.url = '/readiness';
  checkInsRouter(req, res, next);
});
app.use('/readiness', (req, res, next) => {
  req.url = '/readiness';
  checkInsRouter(req, res, next);
});
app.use('/api/v1/progress/summary', (req, res, next) => {
  req.url = '/progress/summary';
  checkInsRouter(req, res, next);
});
app.use('/progress/summary', (req, res, next) => {
  req.url = '/progress/summary';
  checkInsRouter(req, res, next);
});
app.use('/api/v1/photos', photosRouter);
app.use('/photos', photosRouter);
app.use('/api/v1/compare', (req, res, next) => {
  req.url = '/compare';
  photosRouter(req, res, next);
});
app.use('/compare', (req, res, next) => {
  req.url = '/compare';
  photosRouter(req, res, next);
});

// Account export, deletion, and jobs
app.use('/api/v1/me', accountRouter);
app.use('/me', accountRouter);
app.use('/api/v1/jobs', accountRouter);
app.use('/jobs', accountRouter);

// Reminders
app.use('/api/v1/reminders', remindersRouter);
app.use('/reminders', remindersRouter);

// Workout CSV import
app.use('/api/v1/imports', importsRouter);
app.use('/imports', importsRouter);

// Feature Flag Guard: AI Coach (default off in this release, PRD Section 3, Brief Section 5)
const aiCoachGuard = (_req, res, next) => {
  if (isFlagEnabled('ai_coach')) {
    return next();
  }
  return res.status(404).json({
    code: 'NOT_FOUND',
    message: 'The requested resource was not found'
  });
};

// Coach context transparency
app.use('/api/v1/coach/context', aiCoachGuard, coachContextRouter);
app.use('/coach/context', aiCoachGuard, coachContextRouter);

// Coach conversation, messages, proposals & rescheduler
app.use('/api/v1/coach', aiCoachGuard, coachRouter);
app.use('/coach', aiCoachGuard, coachRouter);

// Clinical rehab protocols and reviewers admin tooling
app.use('/api/v1/admin', adminRehabRouter);
app.use('/admin', adminRehabRouter);

// User rehab engine, programs catalog, and logging
app.use('/api/v1/rehab', rehabRouter);
app.use('/rehab', rehabRouter);

// Return-to-training ladder stages
app.use('/api/v1/return-stages', returnStagesRouter);
app.use('/return-stages', returnStagesRouter);

// Clinical reports & safety acknowledgement
app.use('/api/v1/reports', reportsRouter);
app.use('/reports', reportsRouter);
app.use('/api/v1/safety', reportsRouter);
app.use('/safety', reportsRouter);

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
