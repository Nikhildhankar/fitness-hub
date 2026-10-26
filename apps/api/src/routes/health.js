import { Router } from 'express';

const router = Router();

// Liveness probe
router.get('/healthz', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString()
  });
});

// Readiness probe
router.get('/readyz', (_req, res) => {
  // Service readiness checks can be expanded to check active DB/Redis connections
  res.status(200).json({
    ready: true,
    services: {
      api: 'ok'
    },
    timestamp: new Date().toISOString()
  });
});

export default router;
