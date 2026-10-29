import { openDB } from 'idb';

const DB_VERSION = 1;

let lastMs = 0;
let seq = 0;

/**
 * Generate RFC 9562 compliant UUIDv7 with monotonic sequence counter.
 * 48-bit Unix timestamp in ms + 4-bit ver (7) + 12-bit seq + 2-bit var (10) + 62-bit rand.
 */
export function generateUuidV7() {
  let now = Date.now();
  if (now <= lastMs) {
    seq = (seq + 1) & 0xfff;
    now = lastMs;
  } else {
    lastMs = now;
    // SECURITY S-55: use CSPRNG for sequence initial offset, never Math.random()
    const seqBuf = new Uint16Array(1);
    crypto.getRandomValues(seqBuf);
    seq = seqBuf[0] & 0x7ff; // 11-bit initial offset
  }

  const bytes = new Uint8Array(16);

  // Always use CSPRNG (S-55) — crypto.getRandomValues is universally available
  crypto.getRandomValues(bytes);

  // 48-bit timestamp
  bytes[0] = (now / 0x10000000000) & 0xff;
  bytes[1] = (now / 0x100000000) & 0xff;
  bytes[2] = (now / 0x1000000) & 0xff;
  bytes[3] = (now / 0x10000) & 0xff;
  bytes[4] = (now / 0x100) & 0xff;
  bytes[5] = now & 0xff;

  // Version 7 in high 4 bits of bytes[6], followed by top 4 bits of seq
  bytes[6] = 0x70 | ((seq >> 8) & 0x0f);
  // Lower 8 bits of seq in bytes[7]
  bytes[7] = seq & 0xff;

  // Variant 10xx in high 2 bits of bytes[8]
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  // Format as hex string with hyphens
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

let currentUserId = null;
let dbPromise = null;

export function setIndexedDbUser(userId) {
  if (currentUserId !== userId) {
    if (dbPromise) {
      dbPromise.then((db) => db.close()).catch(() => {});
      dbPromise = null;
    }
    currentUserId = userId || null;
  }
}

export function getDb(userId) {
  const effectiveUserId = userId || currentUserId;
  const dbName = effectiveUserId ? `fh-${effectiveUserId}` : 'fh-guest';

  if (!dbPromise || currentUserId !== effectiveUserId) {
    currentUserId = effectiveUserId;
    dbPromise = openDB(dbName, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('active_session')) {
          db.createObjectStore('active_session', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('sets_cache')) {
          const setsStore = db.createObjectStore('sets_cache', { keyPath: 'clientId' });
          setsStore.createIndex('sessionId', 'sessionId', { unique: false });
        }
        if (!db.objectStoreNames.contains('sync_queue')) {
          const queueStore = db.createObjectStore('sync_queue', {
            keyPath: 'id',
            autoIncrement: true
          });
          queueStore.createIndex('timestamp', 'timestamp', { unique: false });
        }
      }
    });
  }
  return dbPromise;
}

export async function deleteUserDb(userId) {
  const targetId = userId || currentUserId;
  const dbName = targetId ? `fh-${targetId}` : 'fh-guest';
  if (dbPromise) {
    try {
      const db = await dbPromise;
      db.close();
    } catch (_err) {
      // Ignore database closure errors during tear-down
    }
    dbPromise = null;
  }
  if (typeof indexedDB !== 'undefined') {
    try {
      indexedDB.deleteDatabase(dbName);
    } catch (e) {
      console.warn('Error deleting user database:', e);
    }
  }
}

export async function saveActiveSession(session) {
  const db = await getDb();
  await db.put('active_session', session);
}

export async function getActiveSession() {
  const db = await getDb();
  const all = await db.getAll('active_session');
  return all.length > 0 ? all[0] : null;
}

export async function clearActiveSession() {
  const db = await getDb();
  await db.clear('active_session');
}

export async function cacheSet(setRecord) {
  const db = await getDb();
  await db.put('sets_cache', setRecord);
}

export async function getCachedSets(sessionId) {
  const db = await getDb();
  const tx = db.transaction('sets_cache', 'readonly');
  const index = tx.store.index('sessionId');
  return await index.getAll(sessionId);
}

export async function getCachedSet(clientId) {
  const db = await getDb();
  return await db.get('sets_cache', clientId);
}

export async function removeCachedSet(clientId) {
  const db = await getDb();
  await db.delete('sets_cache', clientId);
}

export async function enqueueTask(task) {
  const db = await getDb();
  const id = await db.add('sync_queue', {
    ...task,
    timestamp: task.timestamp || Date.now()
  });
  return id;
}

export async function getPendingTasks() {
  const db = await getDb();
  return await db.getAll('sync_queue');
}

export async function dequeueTask(id) {
  const db = await getDb();
  await db.delete('sync_queue', id);
}

export async function clearSyncQueue() {
  const db = await getDb();
  await db.clear('sync_queue');
}

export async function closeDb() {
  if (dbPromise) {
    const db = await dbPromise;
    db.close();
    dbPromise = null;
  }
}
