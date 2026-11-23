// Device-side storage for offline work: a read cache of records the user has
// already loaded, and an outbox queue of changes waiting to reach the server.
const DB_NAME = 'howl-offline';
const DB_VERSION = 1;
const CACHE = 'cache';
const QUEUE = 'queue';

let dbPromise = null;

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(CACHE)) db.createObjectStore(CACHE);
      if (!db.objectStoreNames.contains(QUEUE)) {
        db.createObjectStore(QUEUE, { keyPath: 'id', autoIncrement: true });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function run(storeName, mode, action) {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, mode);
        const request = action(tx.objectStore(storeName));
        tx.oncomplete = () => resolve(request ? request.result : undefined);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      })
  );
}

export function cacheGet(key) {
  return run(CACHE, 'readonly', (s) => s.get(key)).catch(() => null);
}

export function cacheSet(key, value) {
  return run(CACHE, 'readwrite', (s) => s.put(value, key)).catch(() => null);
}

// Records are cached per device, so they must not outlive the person who loaded them.
// Called on sign-out (see AuthContext) before the session is dropped.
export function cacheClear() {
  return run(CACHE, 'readwrite', (s) => s.clear()).catch(() => null);
}

export function queueClear() {
  return run(QUEUE, 'readwrite', (s) => s.clear()).catch(() => null);
}

export function queueAdd(item) {
  return run(QUEUE, 'readwrite', (s) => s.add(item)).catch(() => null);
}

export function queueAll() {
  return run(QUEUE, 'readonly', (s) => s.getAll())
    .then((rows) => rows || [])
    .catch(() => []);
}

export function queueUpdate(item) {
  return run(QUEUE, 'readwrite', (s) => s.put(item)).catch(() => null);
}

export function queueRemove(id) {
  return run(QUEUE, 'readwrite', (s) => s.delete(id)).catch(() => null);
}