// BASE44-SEAM (data): this module plus src/lib/offline/repo.js are the only places that know
// where records come from. Rewriting the two of them re-points the whole app.
// The app's single data-access layer.
//
// Every screen imports `base44` from here instead of '@/api/base44Client'. The shape is
// identical, so no call site changes — but every record read and write is routed through the
// offline-aware repo (src/lib/offline/repo.js): server first, device cache when the connection
// is gone, and writes queued in an outbox that replays on reconnect.
//
// Why: replacing the Base44 API should mean changing this file plus repo.js, not 36 screens.
//
// Auth, functions, integrations and users pass through untouched — they are not record access
// and must never be queued (a queued sign-in would be a security problem).
//
// See docs/ARCHITECTURE.md ("Data") and docs/MIGRATION_MAP.md §2.
import { selfHostedClient as sdk } from '@/api/selfHostedClient';
import * as repo from '@/lib/offline/repo';

function adapter(entity) {
  return {
    list: async (sort, limit) => (await repo.listAll(entity, sort, limit)).data,
    filter: async (filter, sort, limit) => (await repo.list(entity, filter, sort, limit)).data,
    create: async (payload) => (await repo.create(entity, payload)).record,
    update: (recordId, patch) => repo.update(entity, recordId, patch),
    delete: (recordId) => repo.remove(entity, recordId),
    bulkCreate: (records) => repo.bulkCreate(entity, records),
    bulkUpdate: (records) => repo.bulkUpdate(entity, records),
    subscribe: (handler) => repo.subscribe(entity, handler),
  };
}

const adapters = new Map();

// Lazy per-entity adapters, so adding an entity needs no change here.
const entities = new Proxy(
  {},
  {
    get(_target, name) {
      if (typeof name !== 'string') return undefined;
      if (!adapters.has(name)) adapters.set(name, adapter(name));
      return adapters.get(name);
    },
  }
);

export const base44 = {
  entities,
  auth: sdk.auth,
  functions: sdk.functions,
  integrations: sdk.integrations,
  users: sdk.users,
  analytics: sdk.analytics,
};

// Raw client, for the rare call that must bypass the offline layer (never for records).
export { sdk };