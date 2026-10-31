import { describe, it, expect, vi, beforeEach } from 'vitest';
import { privateApi, checkupApi } from '../src/api/index.js';

describe('API Clients (privateApi & checkupApi)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('1. checkupApi', () => {
    it('submits a weekly check-in with PUT and JSON payload', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ success: true, weekStart: '2026-10-26' })
      });
      global.fetch = mockFetch;

      const payload = {
        weightKg: 78.5,
        energy: 4,
        pain: 2,
        injuryStatus: []
      };

      const result = await checkupApi.weekly.submit('2026-10-26', payload);

      expect(mockFetch).toHaveBeenCalledWith(
        '/api/v1/checkins/2026-10-26',
        expect.objectContaining({
          method: 'PUT',
          credentials: 'include',
          body: JSON.stringify(payload)
        })
      );
      expect(result.success).toBe(true);
    });

    it('submits daily readiness checkup via PUT per OpenAPI contract', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ readinessScore: 85 })
      });
      global.fetch = mockFetch;

      const payload = { onDate: '2026-10-30', sleep: 4, soreness: 2, energy: 4 };
      const res = await checkupApi.readiness.submit(payload);

      expect(mockFetch).toHaveBeenCalledWith(
        '/api/v1/readiness',
        expect.objectContaining({
          method: 'PUT',
          body: JSON.stringify(payload)
        })
      );
      expect(res.readinessScore).toBe(85);
    });

    it('runs system liveness and diagnostic checkups', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ status: 'healthy', uptimeSeconds: 120 })
      });
      global.fetch = mockFetch;

      const liveness = await checkupApi.system.checkLiveness();
      expect(mockFetch).toHaveBeenCalledWith('/healthz', expect.anything());
      expect(liveness.status).toBe('healthy');

      const diag = await checkupApi.system.runDiagnosticCheckup();
      expect(mockFetch).toHaveBeenCalledWith('/api/v1/checkup', expect.anything());
      expect(diag.uptimeSeconds).toBe(120);
    });
  });

  describe('2. privateApi', () => {
    it('calls private injuries and sessions endpoints with credentials include', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ id: 'inj-1', bodyArea: 'knee_r' })
      });
      global.fetch = mockFetch;

      const inj = await privateApi.injuries.create({ bodyArea: 'knee_r', severity: 5 });
      expect(mockFetch).toHaveBeenCalledWith(
        '/api/v1/injuries',
        expect.objectContaining({
          method: 'POST',
          credentials: 'include'
        })
      );
      expect(inj.id).toBe('inj-1');
    });

    it('throws structured error with status and code when response is not ok', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 422,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ code: 'RULE_VIOLATION', message: 'Exercise is contraindicated' })
      });
      global.fetch = mockFetch;

      await expect(
        privateApi.sessions.logSet('sess-1', { exerciseId: 'squat' })
      ).rejects.toMatchObject({
        status: 422,
        code: 'RULE_VIOLATION',
        message: 'Exercise is contraindicated'
      });
    });
  });
});

