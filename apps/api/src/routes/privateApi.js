import { Router } from 'express';

// Private and User-Scoped Feature Routers
import exercisesRouter from './exercises.js';
import mediaRouter from './media.js';
import customExercisesRouter from './custom-exercises.js';
import injuriesRouter from './injuries.js';
import healthProfileRouter from './health-profile.js';
import plansRouter from './plans.js';
import programsRouter from './programs.js';
import userProgramsRouter from './user-programs.js';
import sessionsRouter from './sessions.js';
import recordsRouter from './records.js';
import meRouter from './me.js';
import onboardingRouter from './onboarding.js';
import checkInsRouter from './check-ins.js';
import photosRouter from './photos.js';
import accountRouter from './account.js';
import remindersRouter from './reminders.js';
import importsRouter from './imports.js';
import adminRehabRouter from './admin-rehab.js';
import rehabRouter from './rehab.js';
import returnStagesRouter from './return-stages.js';
import reportsRouter from './reports.js';

export const privateApiRouter = Router();

// 1. Exercise Library & Media Management
privateApiRouter.use('/api/v1/exercises', exercisesRouter);
privateApiRouter.use('/api/v1/media', mediaRouter);
privateApiRouter.use('/api/v1/custom-exercises', customExercisesRouter);

// 2. Injuries & Clinical Health Profile
privateApiRouter.use('/api/v1/injuries', injuriesRouter);
privateApiRouter.use('/api/v1/health-profile', healthProfileRouter);

// 3. Workout Plans, Programs & Generator
privateApiRouter.use('/api/v1/plans', plansRouter);
privateApiRouter.use('/api/v1/programs', programsRouter);
privateApiRouter.use('/api/v1/user-programs', userProgramsRouter);

// 4. Live Sessions, History & Personal Records
privateApiRouter.use('/api/v1/sessions', sessionsRouter);
privateApiRouter.use('/api/v1/records', recordsRouter);

// 5. Onboarding & User Profile
privateApiRouter.use('/api/v1/me/onboarding', onboardingRouter);
privateApiRouter.use('/me/onboarding', onboardingRouter);
privateApiRouter.use('/api/v1/me', meRouter);
privateApiRouter.use('/me', meRouter);

// 6. Check-Ins, Daily Readiness & Progress Summary
privateApiRouter.use('/api/v1/checkins', checkInsRouter);
privateApiRouter.use('/checkins', checkInsRouter);
privateApiRouter.use('/api/v1/check-ins', checkInsRouter);
privateApiRouter.use('/check-ins', checkInsRouter);
privateApiRouter.use('/api/v1/readiness', (req, res, next) => {
  req.url = '/readiness';
  checkInsRouter(req, res, next);
});
privateApiRouter.use('/readiness', (req, res, next) => {
  req.url = '/readiness';
  checkInsRouter(req, res, next);
});
privateApiRouter.use('/api/v1/progress/summary', (req, res, next) => {
  req.url = '/progress/summary';
  checkInsRouter(req, res, next);
});
privateApiRouter.use('/progress/summary', (req, res, next) => {
  req.url = '/progress/summary';
  checkInsRouter(req, res, next);
});

// 7. Progress Photos & Visual Comparison Studio
privateApiRouter.use('/api/v1/photos', photosRouter);
privateApiRouter.use('/photos', photosRouter);
privateApiRouter.use('/api/v1/compare', (req, res, next) => {
  req.url = '/compare';
  photosRouter(req, res, next);
});
privateApiRouter.use('/compare', (req, res, next) => {
  req.url = '/compare';
  photosRouter(req, res, next);
});

// 8. Account Ownership, Data Export & Deletion Jobs
privateApiRouter.use('/api/v1/me', accountRouter);
privateApiRouter.use('/me', accountRouter);
privateApiRouter.use('/api/v1/jobs', accountRouter);
privateApiRouter.use('/jobs', accountRouter);

// 9. Reminders & Background Cadence
privateApiRouter.use('/api/v1/reminders', remindersRouter);
privateApiRouter.use('/reminders', remindersRouter);

// 10. Workout CSV Import
privateApiRouter.use('/api/v1/imports', importsRouter);
privateApiRouter.use('/imports', importsRouter);

// 11. Physio Rehab Admin Tooling & User Engine
privateApiRouter.use('/api/v1/admin', adminRehabRouter);
privateApiRouter.use('/admin', adminRehabRouter);
privateApiRouter.use('/api/v1/rehab', rehabRouter);
privateApiRouter.use('/rehab', rehabRouter);

// 12. Return Stages, Physio PDF Reports & Safety Acknowledgements
privateApiRouter.use('/api/v1/return-stages', returnStagesRouter);
privateApiRouter.use('/return-stages', returnStagesRouter);
privateApiRouter.use('/api/v1/reports', reportsRouter);
privateApiRouter.use('/reports', reportsRouter);
privateApiRouter.use('/api/v1/safety', reportsRouter);
privateApiRouter.use('/safety', reportsRouter);

export default privateApiRouter;

