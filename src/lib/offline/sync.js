// BASE44-SEAM (data): replays the offline outbox against the record API. Port the four branches
// in flushQueue() when the backend changes.
import { base44 } from '@/api/base44Client';
import { queueAdd, queueAll, queueRemove, queueUpdate } from './db';

const listeners = new Set();

let state = {
  online: typeof navigator === 'undefined' ? true : navigator.onLine,
  pending: 0,
  syncing: false,
  lastSyncedAt: null,
  error: '',
};

function emit(patch) {
  state = { ...state, ...patch };
  listeners.forEach((fn) => fn(state));
}

export function getSyncState() {
  return state;
}

export function subscribeSync(fn) {
  listeners.add(fn);
  fn(state);
  return () => listeners.delete(fn);
}

export function isNetworkError(err) {
  if (!err) return false;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  const message = `${err.message || err}`.toLowerCase();
  return /failed to fetch|networkerror|network request failed|load failed|fetch failed|timeout|timed out|offline|connection/.test(
    message
  );
}

export function isAuthenticationError(err) {
  const status = err?.status || err?.response?.status;
  return status === 401 || status === 403;
}

export async function refreshPendingCount() {
  const items = await queueAll();
  emit({ pending: items.length });
  return items.length;
}

// Local ids created on the device get swapped for the real record id once the
// create reaches the server, so later edits to the same record land correctly.
function resolveIds(value, idMap) {
  if (Array.isArray(value)) return value.map((v) => resolveIds(v, idMap));
  if (value && typeof value === 'object') {
    const out = {};
    Object.keys(value).forEach((key) => {
      out[key] = resolveIds(value[key], idMap);
    });
    return out;
  }
  if (typeof value === 'string' && idMap[value]) return idMap[value];
  return value;
}

export async function enqueue({ entity, op, recordId, payload, tempId, functionName }) {
  await queueAdd({
    entity,
    op,
    recordId,
    payload,
    tempId,
    functionName,
    queuedAt: new Date().toISOString(),
    attempts: 0,
  });
  await refreshPendingCount();
  if (state.online) flushQueue();
}

let flushPromise = null;
let sessionValidated = false;

export function markSessionValidated(value) {
  sessionValidated = Boolean(value);
  if (sessionValidated && state.online) flushQueue();
}

export function flushQueue() {
  if (flushPromise) return flushPromise;
  flushPromise = (async () => {
    if (!sessionValidated) return;
    if (!state.online) return;
    const items = await queueAll();
    if (!items.length) {
      emit({ pending: 0 });
      return;
    }
    emit({ syncing: true, error: '' });
    const idMap = {};
    for (const item of items) {
      try {
        const payload = resolveIds(item.payload || {}, idMap);
        if (item.op === 'create') {
          const created = await base44.entities[item.entity].create(payload);
          if (item.tempId && created?.id) idMap[item.tempId] = created.id;
        } else if (item.op === 'update') {
          await base44.entities[item.entity].update(resolveIds(item.recordId, idMap), payload);
        } else if (item.op === 'delete') {
          await base44.entities[item.entity].delete(resolveIds(item.recordId, idMap));
        } else if (item.op === 'invoke') {
          const res = await base44.functions.invoke(item.functionName, payload);
          if (res?.data?.error) throw new Error(res.data.error);
        }
        await queueRemove(item.id);
      } catch (err) {
        const attempts = (item.attempts || 0) + 1;
        if (isAuthenticationError(err)) {
          sessionValidated = false;
          emit({
            syncing: false,
            error: 'Your session is no longer valid. Sign in again.',
          });
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new Event('session-invalid'));
          }
          return;
        }
        if (isNetworkError(err)) {
          await queueUpdate({ ...item, attempts });
          await refreshPendingCount();
          emit({ syncing: false, error: 'Connection lost — your changes are still saved on this device.' });
          return;
        }
        // The server refused this change; after a few tries stop blocking the
        // rest of the queue with it.
        if (attempts >= 3) await queueRemove(item.id);
        else await queueUpdate({ ...item, attempts });
        emit({ error: 'One saved change could not be applied.' });
      }
    }
    const left = await refreshPendingCount();
    emit({
      syncing: false,
      lastSyncedAt: new Date().toISOString(),
      error: left ? state.error : '',
    });
    if (!left && typeof window !== 'undefined') {
      window.dispatchEvent(new Event('offline-sync-complete'));
    }
  })().finally(() => {
    flushPromise = null;
  });
  return flushPromise;
}

let initialized = false;

export function initOfflineSync() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  window.addEventListener('online', () => {
    emit({ online: true });
    flushQueue();
  });
  window.addEventListener('offline', () => emit({ online: false }));
  refreshPendingCount();
  if (state.online) flushQueue();
}