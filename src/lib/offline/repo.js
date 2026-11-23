// BASE44-SEAM (data): the only module that talks to the record API. Everything else reaches it
// through src/lib/data.js.
// Offline-aware record access. Every call tries the server first and falls back
// to what is stored on the device; writes made without a connection go into the
// sync queue and are replayed once the connection returns.
import { base44 } from '@/api/base44Client';
import { cacheGet, cacheSet, queueAll } from './db';
import { enqueue, isNetworkError } from './sync';

function handleAuthenticationFailure(err) {
  const status = err?.status || err?.response?.status;
  if (status === 401 || status === 403) {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('session-invalid'));
    }
  }
}

const TEMP_PREFIX = 'local-';

export function isTempId(id) {
  return typeof id === 'string' && id.startsWith(TEMP_PREFIX);
}

function newTempId() {
  return `${TEMP_PREFIX}${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function matches(record, filter) {
  if (!filter) return true;
  return Object.keys(filter).every((key) => {
    const expected = filter[key];
    // Operator objects ($in, $gte, …) are resolved by the server.
    if (expected && typeof expected === 'object') return true;
    return record[key] === expected;
  });
}

// Layer changes that are still waiting to sync on top of stored records, so the
// screen shows what the user just did even though the server hasn't seen it.
function applyPending(records, entity, filter, queued) {
  let rows = records.filter((r) => matches(r, filter));
  queued.forEach((item) => {
    if (item.entity !== entity) return;
    if (item.op === 'create') {
      const record = { ...item.payload, id: item.tempId, _pending: true };
      if (matches(record, filter)) rows = [record, ...rows];
    } else if (item.op === 'update') {
      rows = rows.map((r) => (r.id === item.recordId ? { ...r, ...item.payload, _pending: true } : r));
    } else if (item.op === 'delete') {
      rows = rows.filter((r) => r.id !== item.recordId);
    }
  });
  return rows;
}

export async function list(entity, filter, sort, limit) {
  const key = `list:${entity}:${JSON.stringify(filter || {})}:${sort || ''}:${limit || ''}`;
  const queued = await queueAll();
  try {
    // The SDK accepts (filter), (filter, sort) or (filter, sort, limit), and also a
    // { sort, limit } options object in the second position. Pass through as given.
    const records =
      sort === undefined && limit === undefined
        ? await base44.entities[entity].filter(filter)
        : limit === undefined
          ? await base44.entities[entity].filter(filter, sort)
          : await base44.entities[entity].filter(filter, sort, limit);
    const data = records || [];
    await cacheSet(key, data);
    return { data: applyPending(data, entity, filter, queued), fromCache: false };
  } catch (err) {
    handleAuthenticationFailure(err);
    if (!isNetworkError(err)) throw err;
    const cached = (await cacheGet(key)) || [];
    return { data: applyPending(cached, entity, filter, queued), fromCache: true };
  }
}

// Whole-collection reads (no filter), for summary screens.
export async function listAll(entity, sort, limit) {
  const key = `all:${entity}:${sort || ''}:${limit || ''}`;
  const queued = await queueAll();
  try {
    const records =
      sort === undefined && limit === undefined
        ? await base44.entities[entity].list()
        : limit === undefined
          ? await base44.entities[entity].list(sort)
          : await base44.entities[entity].list(sort, limit);
    const data = records || [];
    await cacheSet(key, data);
    return { data: applyPending(data, entity, null, queued), fromCache: false };
  } catch (err) {
    handleAuthenticationFailure(err);
    if (!isNetworkError(err)) throw err;
    const cached = (await cacheGet(key)) || [];
    return { data: applyPending(cached, entity, null, queued), fromCache: true };
  }
}

export async function create(entity, payload) {
  if (typeof navigator === 'undefined' || navigator.onLine) {
    try {
      const created = await base44.entities[entity].create(payload);
      return { record: created, pending: false };
    } catch (err) {
      handleAuthenticationFailure(err);
      if (!isNetworkError(err)) throw err;
    }
  }
  const tempId = newTempId();
  await enqueue({ entity, op: 'create', payload, tempId });
  return { record: { ...payload, id: tempId, _pending: true }, pending: true };
}

export async function update(entity, recordId, patch) {
  if (!isTempId(recordId) && (typeof navigator === 'undefined' || navigator.onLine)) {
    try {
      await base44.entities[entity].update(recordId, patch);
      return { pending: false };
    } catch (err) {
      handleAuthenticationFailure(err);
      if (!isNetworkError(err)) throw err;
    }
  }
  await enqueue({ entity, op: 'update', recordId, payload: patch });
  return { pending: true };
}

export async function invoke(functionName, payload) {
  if (/login|logout|resetpassword|verifyotp|register|pendingsetup|getpendingsetup/i.test(functionName)) {
    throw new Error('Authentication operations cannot be replayed from the offline outbox');
  }
  if (typeof navigator === 'undefined' || navigator.onLine) {
    try {
      const res = await base44.functions.invoke(functionName, payload);
      if (res?.data?.error) throw new Error(res.data.error);
      return { data: res?.data, pending: false };
    } catch (err) {
      handleAuthenticationFailure(err);
      if (!isNetworkError(err)) throw err;
    }
  }
  await enqueue({ op: 'invoke', functionName, payload });
  return { pending: true };
}

export async function remove(entity, recordId) {
  if (!isTempId(recordId) && (typeof navigator === 'undefined' || navigator.onLine)) {
    try {
      await base44.entities[entity].delete(recordId);
      return { pending: false };
    } catch (err) {
      handleAuthenticationFailure(err);
      if (!isNetworkError(err)) throw err;
    }
  }
  await enqueue({ entity, op: 'delete', recordId });
  return { pending: true };
}

// Bulk writes stay online-only: they are used for resequencing and multi-select edits,
// where a half-applied batch on the device would be worse than a clear failure.
export async function bulkCreate(entity, records) {
  return base44.entities[entity].bulkCreate(records);
}

export async function bulkUpdate(entity, records) {
  return base44.entities[entity].bulkUpdate(records);
}

// Realtime is a stream, not a fetch, so it passes straight through.
export function subscribe(entity, handler) {
  return base44.entities[entity].subscribe(handler);
}