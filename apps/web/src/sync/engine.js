import {
  generateUuidV7,
  cacheSet,
  getCachedSet,
  saveActiveSession,
  enqueueTask,
  getPendingTasks,
  dequeueTask,
} from '../db/indexeddb.js';

let isDraining = false;

/**
 * Start/create a workout session optimistically:
 * writes to local active_session store and enqueues sync task first,
 * guaranteeing session creation precedes sets in offline FIFO queue.
 */
export async function createSessionOptimistic(sessionData, options = {}) {
  const fetchFn = options.fetchFn || (typeof fetch !== 'undefined' ? fetch : null);
  const clientId = sessionData.clientId || generateUuidV7();

  const sessionRecord = {
    id: clientId,
    clientId,
    planId: sessionData.planId || null,
    status: 'in_progress',
    startedAt: sessionData.startedAt || new Date().toISOString(),
    localDate: sessionData.localDate || new Date().toISOString().slice(0, 10),
    planSnapshot: sessionData.planSnapshot || null,
    createdAt: new Date().toISOString(),
  };

  // 1. Write to active_session in IndexedDB
  await saveActiveSession(sessionRecord);

  // 2. Enqueue creation task in FIFO sync queue
  const taskId = await enqueueTask({
    url: '/api/v1/sessions',
    method: 'POST',
    idempotencyKey: clientId,
    body: {
      clientId,
      planId: sessionData.planId || null,
      startedAt: sessionRecord.startedAt,
      localDate: sessionRecord.localDate,
      planSnapshot: sessionRecord.planSnapshot || undefined,
    },
    headers: options.headers || {},
  });

  // 3. Attempt network drain if online
  if (!options.isOffline && fetchFn) {
    try {
      await drainSyncQueue(fetchFn, options);
    } catch {
      // Network offline leaves task in queue
    }
  }

  return { ...sessionRecord, taskId };
}

/**
 * Log a set optimistically: writes to local cache and sync queue first, then attempts network sync.
 */
export async function logSetOptimistic(setData, options = {}) {
  const fetchFn = options.fetchFn || (typeof fetch !== 'undefined' ? fetch : null);
  const clientId = setData.clientId || generateUuidV7();

  const setRecord = {
    id: clientId,
    clientId,
    sessionId: setData.sessionId,
    exerciseId: setData.exerciseId || null,
    customExerciseId: setData.customExerciseId || null,
    setIndex: setData.setIndex,
    reps: setData.reps !== undefined ? setData.reps : null,
    weightKg: setData.weightKg !== undefined ? setData.weightKg : null,
    durationSeconds: setData.durationSeconds !== undefined ? setData.durationSeconds : null,
    rpe: setData.rpe !== undefined ? setData.rpe : null,
    isWarmup: Boolean(setData.isWarmup),
    status: 'pending',
    flagged: false,
    syncError: null,
    createdAt: new Date().toISOString(),
  };

  // 1. Optimistic write to IndexedDB sets cache
  await cacheSet(setRecord);

  // 2. Enqueue sync task
  const taskId = await enqueueTask({
    url: `/api/v1/sessions/${setData.sessionId}/sets`,
    method: 'POST',
    idempotencyKey: clientId,
    body: {
      clientId,
      exerciseId: setData.exerciseId || null,
      customExerciseId: setData.customExerciseId || null,
      setIndex: setData.setIndex,
      reps: setData.reps,
      weightKg: setData.weightKg,
      durationSeconds: setData.durationSeconds,
      rpe: setData.rpe,
      isWarmup: Boolean(setData.isWarmup),
    },
    headers: options.headers || {},
  });

  // 3. Attempt network drain if online
  if (!options.isOffline && fetchFn) {
    try {
      await drainSyncQueue(fetchFn, options);
    } catch {
      // Network failure leaves task queued for next reconnect
    }
  }

  return { ...setRecord, taskId };
}

/**
 * Edit a set optimistically: updates local cache and enqueues patch task.
 */
export async function editSetOptimistic(setData, options = {}) {
  const fetchFn = options.fetchFn || (typeof fetch !== 'undefined' ? fetch : null);
  const clientId = setData.clientId || setData.id;

  const existing = await getCachedSet(clientId);
  const updatedRecord = {
    ...(existing || {}),
    ...setData,
    clientId,
    status: 'pending',
    updatedAt: new Date().toISOString(),
  };

  await cacheSet(updatedRecord);

  const taskId = await enqueueTask({
    url: `/api/v1/sessions/${setData.sessionId}/sets/${clientId}`,
    method: 'PATCH',
    idempotencyKey: generateUuidV7(),
    body: {
      reps: setData.reps,
      weightKg: setData.weightKg,
      durationSeconds: setData.durationSeconds,
      rpe: setData.rpe,
    },
    headers: options.headers || {},
  });

  if (!options.isOffline && fetchFn) {
    try {
      await drainSyncQueue(fetchFn, options);
    } catch {
      // queued
    }
  }

  return { ...updatedRecord, taskId };
}

/**
 * Delete a set optimistically: preserves tombstone in cache and enqueues delete task.
 * (Phase D: "queue edits and deletes as tombstones")
 */
export async function deleteSetOptimistic(clientId, sessionId, options = {}) {
  const fetchFn = options.fetchFn || (typeof fetch !== 'undefined' ? fetch : null);

  const existing = await getCachedSet(clientId);
  const tombstoneRecord = {
    ...(existing || {}),
    clientId,
    sessionId,
    deleted: true,
    status: 'deleted',
    deletedAt: new Date().toISOString(),
  };

  // Keep the set as a tombstone in sets_cache
  await cacheSet(tombstoneRecord);

  // Enqueue deletion task
  const taskId = await enqueueTask({
    url: `/api/v1/sessions/${sessionId}/sets/${clientId}`,
    method: 'DELETE',
    idempotencyKey: generateUuidV7(),
    body: { clientId },
    headers: options.headers || {},
  });

  if (!options.isOffline && fetchFn) {
    try {
      await drainSyncQueue(fetchFn, options);
    } catch {
      // queued
    }
  }

  return { ...tombstoneRecord, taskId };
}

/**
 * Drain pending tasks from sync queue in FIFO order.
 * Handles 409 and 422: keeps rejected sets in cache, flags them with reasons, and stops blind retries.
 */
export async function drainSyncQueue(fetchFn = fetch, options = {}) {
  if (isDraining) return { drainedCount: 0, skipped: true };
  isDraining = true;

  let drainedCount = 0;
  let remainingCount = 0;

  try {
    const tasks = await getPendingTasks();
    tasks.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));

    for (const task of tasks) {
      try {
        const headers = {
          'Content-Type': 'application/json',
          ...(task.headers || {}),
        };
        if (task.idempotencyKey) {
          headers['Idempotency-Key'] = task.idempotencyKey;
        }

        const res = await fetchFn(task.url, {
          method: task.method || 'POST',
          headers,
          body: task.body ? JSON.stringify(task.body) : undefined,
          credentials: options.credentials || 'include',
        });

        // 200-299: Success
        if (res.status >= 200 && res.status < 300) {
          if (task.body?.clientId) {
            const existing = await getCachedSet(task.body.clientId);
            if (existing) {
              await cacheSet({
                ...existing,
                status: 'synced',
                syncedAt: new Date().toISOString(),
                flagged: false,
                syncError: null,
              });
            }
          }
          await dequeueTask(task.id);
          drainedCount++;
        } else if (res.status === 409) {
          // 409 Conflict: Already recorded by idempotent server — mark synced and dequeue (no blind retry)
          if (task.body?.clientId) {
            const existing = await getCachedSet(task.body.clientId);
            if (existing) {
              await cacheSet({
                ...existing,
                status: 'synced',
                syncedAt: new Date().toISOString(),
                flagged: false,
                syncError: null,
              });
            }
          }
          await dequeueTask(task.id);
          drainedCount++;
        } else if (res.status === 422) {
          // 422 Rule violation: keep the set, flag it for the user, no blind retries (Phase D)
          let errData = {};
          try {
            errData = await res.json();
          } catch {
            // non-json body fallback
          }

          if (task.body?.clientId) {
            const existing = await getCachedSet(task.body.clientId);
            if (existing) {
              await cacheSet({
                ...existing,
                status: 'rejected',
                flagged: true,
                syncError: errData.message || 'Rejected by safety rule (422)',
                rejectedReason: errData.code || 'rule_violation',
                rejectedAt: new Date().toISOString(),
              });
            }
          }
          // Dequeue from sync queue to avoid endless blind retries
          await dequeueTask(task.id);
          drainedCount++;
        } else if (res.status >= 500 || res.status === 0) {
          // Server error or aborted connection: stop draining, retry on next cycle
          break;
        } else {
          // Other 4xx client errors: dequeue to avoid poison pill
          if (task.body?.clientId) {
            const existing = await getCachedSet(task.body.clientId);
            if (existing) {
              await cacheSet({
                ...existing,
                status: 'error',
                flagged: true,
                syncError: `Client error (${res.status})`,
              });
            }
          }
          await dequeueTask(task.id);
          drainedCount++;
        }
      } catch {
        // Network offline or failed fetch: break and wait for reconnect
        break;
      }
    }

    const remaining = await getPendingTasks();
    remainingCount = remaining.length;
    return { drainedCount, remainingCount, success: true };
  } finally {
    isDraining = false;
  }
}

// Auto-register browser online listener
if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('online', () => {
    drainSyncQueue(fetch).catch(() => {});
  });
}
