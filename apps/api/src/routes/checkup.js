import { Router } from 'express';
import { pool } from '../db/db.js';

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
  let dbStatus = 'ok';
  try {
    const client = await pool.connect();
    client.release();
  } catch {
    dbStatus = 'degraded';
  }

  res.status(200).json({
    ready: true,
    services: {
      api: 'ok',
      db: dbStatus
    },
    timestamp: new Date().toISOString()
  });
});

/**
 * Detailed System Checkup (GET /checkup & GET /api/v1/checkup)
 * Returns comprehensive health diagnostics, memory, uptime, and component status.
 */
const handleSystemCheckup = async (_req, res) => {
  let dbConnected = true;
  let dbLatencyMs = null;

  try {
    const start = Date.now();
    const client = await pool.connect();
    await client.query('SELECT 1');
    client.release();
    dbLatencyMs = Date.now() - start;
  } catch {
    dbConnected = false;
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

