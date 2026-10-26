import {
  generateUuidV7,
  cacheSet,
  enqueueTask,
  getPendingTasks,
  dequeueTask,
} from '../db/indexeddb.js';

let isDraining = false;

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
    } catch (err) {
      // Network failure leaves task queued for next reconnect
    }
  }

  return { ...setRecord, taskId };
}

/**
 * Drain pending tasks from sync queue in FIFO order.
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

        // 200, 201, 204 or 409 (already processed by idempotent server)
        if (res.status >= 200 && res.status < 300) {
          await dequeueTask(task.id);
          drainedCount++;
        } else if (res.status === 409) {
          // Idempotency conflict / duplicate - server already has it
          await dequeueTask(task.id);
          drainedCount++;
        } else if (res.status >= 500 || res.status === 0) {
          // Server error or aborted connection: stop draining, retry on next cycle
          break;
        } else {
          // 4xx validation or other client errors: dequeue to avoid poison pill
          await dequeueTask(task.id);
          drainedCount++;
        }
      } catch (networkErr) {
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
