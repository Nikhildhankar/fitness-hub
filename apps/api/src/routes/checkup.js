import { Router } from 'express';
import { pool } from '../db/db.js';
import { config } from '../config/env.js';

export const checkupRouter = Router();

/**
 * Liveness probe (GET /healthz)
 * Confirms process is running and accepting HTTP requests.
 */
checkupRouter.get('/healthz', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString()
  });
});

/**
 * Readiness probe (GET /readyz)
 * Confirms application dependencies and services are ready.
 */
checkupRouter.get('/readyz', async (_req, res) => {
  let dbOk = true;
  let client;
  try {
    client = await pool.connect();
    await client.query('SELECT 1');
  } catch {
    dbOk = false;
  } finally {
    if (client) client.release();
  }

  const statusCode = dbOk ? 200 : 503;
  if (config.NODE_ENV === 'production') {
    return res.status(statusCode).json({
      status: dbOk ? 'ok' : 'not ok'
    });
  }

  return res.status(200).json({
    status: dbOk ? 'ok' : 'not ok',
    ready: true,
    services: {
      api: 'ok',
      db: dbOk ? 'ok' : 'degraded'
    },
    timestamp: new Date().toISOString()
  });
});

/**
 * Detailed System Checkup (GET /checkup & GET /api/v1/checkup)
 * Restricted in production (PRD Section 6); returns diagnostics in dev/test.
 */
const handleSystemCheckup = async (_req, res) => {
  if (config.NODE_ENV === 'production') {
    return res.status(404).json({
      code: 'NOT_FOUND',
      message: 'The requested resource was not found'
    });
  }
  let dbConnected = true;
  let dbLatencyMs = null;
  let client;

  try {
    const start = Date.now();
    client = await pool.connect();
    await client.query('SELECT 1');
    dbLatencyMs = Date.now() - start;
  } catch {
    dbConnected = false;
  } finally {
    if (client) client.release();
  }

  const memory = process.memoryUsage();

  res.status(200).json({
    status: dbConnected ? 'healthy' : 'degraded',
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    checks: {
      api: { status: 'healthy', port: process.env.PORT || 3000 },
      database: {
        status: dbConnected ? 'connected' : 'unreachable',
        latencyMs: dbLatencyMs
      },
      rulesEngine: { status: 'deterministic-active', zeroAi: true }
    },
    system: {
      nodeVersion: process.version,
      memory: {
        rssMb: Math.round(memory.rss / (1024 * 1024)),
        heapUsedMb: Math.round(memory.heapUsed / (1024 * 1024)),
        heapTotalMb: Math.round(memory.heapTotal / (1024 * 1024))
      }
    }
  });
};

checkupRouter.get('/checkup', handleSystemCheckup);
checkupRouter.get('/api/v1/checkup', handleSystemCheckup);

export default checkupRouter;
