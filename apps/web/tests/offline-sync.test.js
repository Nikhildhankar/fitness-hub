import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  generateUuidV7,
  getCachedSets,
  getCachedSet,
  getPendingTasks,
  clearSyncQueue,
  closeDb
} from '../src/db/indexeddb.js';
import {
  logSetOptimistic,
  createSessionOptimistic,
  editSetOptimistic,
  deleteSetOptimistic,
  drainSyncQueue
} from '../src/sync/engine.js';

describe('Offline Session Logging & Sync Protocol (WORK-07)', () => {
  beforeEach(async () => {
    await clearSyncQueue();
  });

  afterEach(async () => {
    await closeDb();
  });

  describe('RFC 9562 UUIDv7 Generator', () => {
    it('generates valid, time-ordered, collision-free UUIDv7 strings', () => {
      const uuids = Array.from({ length: 100 }, () => generateUuidV7());

      // Valid format: 8-4-4-4-12 hex
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
      expect(uuids.every((u) => uuidRegex.test(u))).toBe(true);

      // All unique
      const set = new Set(uuids);
      expect(set.size).toBe(100);

      // Monotonically non-decreasing time order
      for (let i = 1; i < uuids.length; i++) {
        expect(uuids[i] >= uuids[i - 1]).toBe(true);
      }
    });
  });

  describe('Optimistic Local Caching', () => {
    it('caches sets locally before network sync', async () => {
      const sessionId = generateUuidV7();
      const exerciseId = generateUuidV7();

      const result = await logSetOptimistic(
        {
          sessionId,
          exerciseId,
          setIndex: 0,
          reps: 8,
          weightKg: 80,
          rpe: 8
        },
        { isOffline: true }
      );

      expect(result.id).toBeDefined();
      expect(result.status).toBe('pending');

      const cached = await getCachedSets(sessionId);
      expect(cached.length).toBe(1);
      expect(cached[0].clientId).toBe(result.clientId);
      expect(cached[0].reps).toBe(8);

      const pendingTasks = await getPendingTasks();
      expect(pendingTasks.length).toBe(1);
      expect(pendingTasks[0].idempotencyKey).toBe(result.clientId);
    });
  });

  describe('Chaos Network Simulation: 50 Iterations (AC W7)', () => {
    it('guarantees zero lost sets and zero duplicates over 50 offline-drop-reconnect cycles', async () => {
      const serverDatabase = new Map(); // Simulates server-side idempotency storage
      let networkOnline = false;

      // Mock fetch communicating with the simulated server
      const mockFetch = async (url, options) => {
        if (!networkOnline) {
          throw new Error('TypeError: Failed to fetch (Network offline)');
        }

        const idempotencyKey = options.headers['Idempotency-Key'];
        const body = JSON.parse(options.body);

        // Server-side UNIQUE (user_id, client_id) deduplication
        if (serverDatabase.has(idempotencyKey)) {
          return {
            status: 409,
            json: async () => ({ code: 'CONFLICT', message: 'Set already logged' })
          };
        }

        serverDatabase.set(idempotencyKey, body);
        return {
          status: 201,
          json: async () => ({ id: generateUuidV7(), ...body })
        };
      };

      const testSessionId = generateUuidV7();
      const totalCycles = 50;
      let totalLoggedSets = 0;

      for (let cycle = 0; cycle < totalCycles; cycle++) {
        // 1. User logs sets while offline (e.g. basement gym)
        networkOnline = false;
        const setsInThisCycle = (cycle % 3) + 1; // 1, 2, or 3 sets

        for (let s = 0; s < setsInThisCycle; s++) {
          await logSetOptimistic(
            {
              sessionId: testSessionId,
              exerciseId: generateUuidV7(),
              setIndex: totalLoggedSets,
              reps: 10 + s,
              weightKg: 60 + cycle,
              rpe: 7.5
            },
            { isOffline: true, fetchFn: mockFetch }
          );
          totalLoggedSets++;
        }

        // 2. Abrupt attempt to sync while network is flaky / drops mid-sync
        try {
          await drainSyncQueue(mockFetch);
        } catch (e) {
          // Expected failure while offline
        }

        // 3. Network reconnects
        networkOnline = true;

        // 4. Drain queue
        const drainResult = await drainSyncQueue(mockFetch);
        expect(drainResult.remainingCount).toBe(0);
      }

      // Final verification: exactly totalLoggedSets stored on server, zero duplicates, zero lost sets
      expect(serverDatabase.size).toBe(totalLoggedSets);

      const pending = await getPendingTasks();
      expect(pending.length).toBe(0);
    });
  });

  describe('Phase D: Resilient Sync Queue, 409 & 422 Handling, and Tombstones', () => {
    it('enqueues session creation BEFORE sets in offline FIFO queue', async () => {
      const sessionId = generateUuidV7();

      // 1. Start session offline
      await createSessionOptimistic(
        { clientId: sessionId, planId: generateUuidV7() },
        { isOffline: true }
      );

      // 2. Log two sets offline
      await logSetOptimistic(
        { sessionId, exerciseId: generateUuidV7(), setIndex: 0, reps: 10, weightKg: 80, rpe: 8 },
        { isOffline: true }
      );
      await logSetOptimistic(
        { sessionId, exerciseId: generateUuidV7(), setIndex: 1, reps: 10, weightKg: 80, rpe: 8 },
        { isOffline: true }
      );

      // 3. Inspect FIFO tasks in queue
      const tasks = await getPendingTasks();
      expect(tasks.length).toBe(3);
      expect(tasks[0].url).toBe('/api/v1/sessions');
      expect(tasks[0].method).toBe('POST');
      expect(tasks[1].url).toBe(`/api/v1/sessions/${sessionId}/sets`);
      expect(tasks[2].url).toBe(`/api/v1/sessions/${sessionId}/sets`);
    });

    it('handles 409 conflict gracefully: marks set synced and removes from queue without retrying', async () => {
      const sessionId = generateUuidV7();
      const set = await logSetOptimistic(
        { sessionId, exerciseId: generateUuidV7(), setIndex: 0, reps: 8, weightKg: 100, rpe: 8.5 },
        { isOffline: true }
      );

      // Mock fetch returning 409 Conflict (e.g. duplicate UUID already logged)
      const mockFetch409 = async () => ({
        status: 409,
        json: async () => ({ code: 'CONFLICT', message: 'Set already logged' })
      });

      const drainResult = await drainSyncQueue(mockFetch409);
      expect(drainResult.drainedCount).toBe(1);
      expect(drainResult.remainingCount).toBe(0);

      // Task must be dequeued (no blind retry loop)
      const pending = await getPendingTasks();
      expect(pending.length).toBe(0);

      // Set in cache marked as synced
      const cached = await getCachedSet(set.clientId);
      expect(cached.status).toBe('synced');
    });

    it('handles 422 rule violation: preserves set in cache, flags for user, and stops blind retry', async () => {
      const sessionId = generateUuidV7();
      const set = await logSetOptimistic(
        { sessionId, exerciseId: generateUuidV7(), setIndex: 0, reps: 5, weightKg: 140, rpe: 9 },
        { isOffline: true }
      );

      // Mock fetch returning 422 Unprocessable Entity (e.g. active injury rule violation)
      const mockFetch422 = async () => ({
        status: 422,
        json: async () => ({
          code: 'RULE_VIOLATION',
          message: 'Exercise contraindicated for acute lumbar strain'
        })
      });

      const drainResult = await drainSyncQueue(mockFetch422);
      expect(drainResult.drainedCount).toBe(1);
      expect(drainResult.remainingCount).toBe(0);

      // Task must be dequeued so we do not retry blindly
      const pending = await getPendingTasks();
      expect(pending.length).toBe(0);

      // Set remains in cache, flagged for user attention
      const cached = await getCachedSet(set.clientId);
      expect(cached).toBeDefined();
      expect(cached.status).toBe('rejected');
      expect(cached.flagged).toBe(true);
      expect(cached.syncError).toContain('lumbar strain');
    });

    it('queues edits and preserves tombstones on delete', async () => {
      const sessionId = generateUuidV7();
      const set = await logSetOptimistic(
        { sessionId, exerciseId: generateUuidV7(), setIndex: 0, reps: 10, weightKg: 75, rpe: 7 },
        { isOffline: true }
      );

      // Edit set offline
      await editSetOptimistic(
        { clientId: set.clientId, sessionId, reps: 12, weightKg: 75, rpe: 7.5 },
        { isOffline: true }
      );

      let cached = await getCachedSet(set.clientId);
      expect(cached.reps).toBe(12);

      // Delete set offline
      await deleteSetOptimistic(set.clientId, sessionId, { isOffline: true });

      // In cache: tombstone preserved with deleted: true
      cached = await getCachedSet(set.clientId);
      expect(cached.deleted).toBe(true);
      expect(cached.status).toBe('deleted');
      expect(cached.deletedAt).toBeDefined();

      // In queue: tasks include POST, PATCH, DELETE
      const tasks = await getPendingTasks();
      expect(tasks.length).toBe(3);
      expect(tasks[1].method).toBe('PATCH');
      expect(tasks[2].method).toBe('DELETE');
    });
  });
});
