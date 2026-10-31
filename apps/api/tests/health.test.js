import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';

describe('Health Endpoints', () => {
  it('GET /healthz returns 200 with status ok', async () => {
    const res = await request(app).get('/healthz');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('status', 'ok');
    expect(res.body).toHaveProperty('timestamp');
  });

  it('GET /readyz returns 200 with readiness data', async () => {
    const res = await request(app).get('/readyz');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('ready', true);
    expect(res.body.services).toHaveProperty('api', 'ok');
  });

  it('GET /checkup and GET /api/v1/checkup return 200 with comprehensive system diagnostics', async () => {
    const res1 = await request(app).get('/checkup');
    expect(res1.status).toBe(200);
    expect(res1.body).toHaveProperty('status');
    expect(res1.body).toHaveProperty('checks');
    expect(res1.body.checks).toHaveProperty('api');
    expect(res1.body.checks).toHaveProperty('rulesEngine');
    expect(res1.body.checks.rulesEngine).toHaveProperty('zeroAi', true);

    const res2 = await request(app).get('/api/v1/checkup');
    expect(res2.status).toBe(200);
    expect(res2.body).toHaveProperty('status');
    expect(res2.body).toHaveProperty('checks');
  });

  it('GET /unknown returns 404 with standard error format', async () => {
    const res = await request(app).get('/nonexistent-route');
    expect(res.status).toBe(404);
    expect(res.body).toHaveProperty('code', 'NOT_FOUND');
    expect(res.body).toHaveProperty('message');
  });
});
