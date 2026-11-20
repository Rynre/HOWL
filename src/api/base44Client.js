import { createClient } from '@base44/sdk';
import { appParams } from '@/lib/app-params';

// BASE44-SEAM (frontend data): this is the single SDK instance every record and function
// call resolves through. `serverUrl: ''` means all requests are same-origin against
// /api/... on the Base44 platform — on any other host those paths do not exist.
//
// To self-host, replace this module with a client exposing the same surface:
//   entities.<Name>.{ list, filter, create, update, delete, bulkCreate, bulkUpdate, subscribe }
//   functions.invoke(name, payload)
// and point it at your own API base URL. See docs/MIGRATION_MAP.md §2 and §4 for the
// exact contract the frontend expects (plain arrays, server-set created_date/updated_date/
// created_by_id, filter operators $in and $gte only).
const { appId, token, functionsVersion, appBaseUrl } = appParams;

//Create a client with authentication required
export const base44 = createClient({
  appId,
  token,
  functionsVersion,
  serverUrl: '',
  requiresAuth: false,
  appBaseUrl
});