# Migration Map — What to Keep, Rewrite, or Replace

A file-level answer to "what changes when this leaves Base44", plus the PostgreSQL mapping and the
data export steps. Nothing here is applied yet; it is the plan.

---

## 1. Verdict at a glance

| Area | Verdict | Effort |
|---|---|---|
| `src/pages/**` (all staff screens) | **Keep** | none, if the API contract is matched |
| `src/pages/public/**` | **Keep** | none |
| `src/components/**` except `ui/` | **Keep** | none |
| `src/components/ui/**` | **Keep** | none (vendored shadcn) |
| `src/index.css`, `tailwind.config.js` | **Keep** | none |
| `src/App.jsx` routing | **Keep** | none |
| `src/lib/offline/**`, `public/sw.js` | **Keep** | none |
| `src/lib/AuthContext.jsx` | **Rewrite 2 calls** | small |
| `src/lib/data.js` + `src/lib/offline/repo.js` | **Replace / rewrite** | the whole data layer, in one place |
| `src/api/base44Client.js` | **Replace** | the SDK instance `data.js` wraps |
| `src/lib/authMfa.js`, `src/lib/authMfaFlow.js` | **Rewrite** | small-medium |
| `src/lib/useSignedUrl.js` | **Rewrite** | small |
| `src/lib/app-params.js` | **Replace** | small |
| `vite.config.js` | **Replace plugin** | small |
| `base44/entities/*.jsonc` | **Keep as spec**, port `rls` to code | the main risk |
| `base44/functions/**` | **Port** (logic kept, runtime changed) | medium |
| `base44/shared/**` | **Port** | small |
| `base44/workflows/**` | **Rebuild** as scheduler + hooks | small-medium |
| `base44/emails/*.html` | **Keep**, re-render | small |
| `docs/**` | **Keep** | none |

Rough shape: the frontend is the asset and survives intact. What you are really building is a
compatible backend — one API, one auth, one storage adapter, one scheduler.

---

## 2. Frontend files that must change

| File | Change |
|---|---|
| `src/api/base44Client.js` | Point at your API base. Either reimplement the SDK surface (`entities.<Name>.{list,filter,create,update,delete,bulkCreate,bulkUpdate,subscribe}`, `functions.invoke`) or replace every caller. Reimplementing is cheaper. |
| `src/lib/app-params.js` | Drop `app_id`, `functions_version`, `app_base_url`; keep a token/session accessor. |
| `src/lib/AuthContext.jsx` | Replace the `/api/apps/public/...public-settings` call and `auth.me()` with your session endpoint. Keep the offline user cache and revalidation logic — it is yours, not the platform's. |
| `src/lib/authMfa.js`, `src/lib/authMfaFlow.js` | Rewrite against your auth provider's MFA. The screens (`MfaFlow`, `MfaManage`, `MfaParts`) can stay. |
| `src/lib/useSignedUrl.js` | Call your storage adapter instead of `CreateFileSignedUrl`. |
| `src/pages/Login.jsx` + `loginWithUsername` | Point the function at your password check. The page needs no change. |
| `vite.config.js` | Remove `@base44/vite-plugin`; add `define`/`env` for your API base. |
| `src/components/profile/AccountSettingsCard.jsx` | `changePassword` → your provider. |
| `src/lib/PageNotFound.jsx` | `logout` → your session clear. |
| `src/pages/OAuthConsent.jsx` | Only needed if you keep provider sign-in. |

**The data seam already exists.** Every screen imports `base44` from `src/lib/data.js`, which
routes records through `src/lib/offline/repo.js`. No screen calls the SDK directly, so step 2 below
is two files, not 36. The method surface `data.js` must keep providing is listed in §4.

---

## 3. Backend: 21 functions → Node handlers

| Base44 | Target |
|---|---|
| `export default async function (req)` (Deno) | Your route handler, same body |
| `createClientFromRequest(req)` | `req.user` + a scoped DB client |
| `base44.asServiceRole` | A privileged DB connection, used only where it is used today |
| `import { secrets } from 'base44:runtime'` | `process.env.*` |
| `import { createClientFromRequest } from 'npm:@base44/sdk@…'` | plain `import` |
| `Response.json(data, {status})` | Same Fetch API shape in Fastify/Express works unchanged |
| Workflow-only functions (`recordLoginEvent`, `notifyScheduleChange`, `sendScheduleNotifications`, `sendTrainingReminders`, `checkExpiringCertifications`) | Called by your scheduler/hooks, not exposed as public routes |

Keep the shared modules as they are — `auth.ts`, `publicGuard.ts`, `loginGuard.ts`,
`employeeInvite.ts`, `employeeSetup.ts` are ordinary TypeScript.

---

## 4. PostgreSQL mapping

One table per entity. Do not normalise the nested data: the app was written against a document
store and the fields are already flat, so a JSONB record plus generated columns for the fields you
filter on is the lowest-friction shape.

```sql
-- pattern, repeated per entity
create table scheduled_class (
  id            text primary key,                 -- opaque id, keep the same values
  data          jsonb not null,                   -- the whole record, as exported
  created_date  timestamptz not null default now(),
  updated_date  timestamptz not null default now(),
  created_by_id text references app_user(id)
);

create index scheduled_class_created_idx on scheduled_class (created_date desc);
create index scheduled_class_instructor_idx on scheduled_class ((data->>'instructor_id'));
create index scheduled_class_start_idx on scheduled_class (((data->>'start_time')::timestamptz));
create index scheduled_class_data_gin on scheduled_class using gin (data jsonb_path_ops);
```

Promote to real columns only the fields actually filtered or sorted:

| Entity | Fields worth a column |
|---|---|
| `ScheduledClass` | `start_time`, `instructor_id`, `status`, `class_type_id` |
| `Shift` | `start_time`, `staff_id`, `status` |
| `TimeEntry` | `clock_in`, `staff_id`, `user_id`, `approval_status` |
| `LedgerEntry` | `date`, `type` |
| `StaffCertification` | `expiration_date`, `staff_id`, `user_id` |
| `Availability` | `staff_id`, `day_of_week` |
| `Message` | `conversation_id`, `sent_at` |
| `Announcement` | `pinned`, `expires_at` |
| `LoginEvent` | `occurred_at`, `event_type` |
| `EmployeeInvite` / `PublicFormToken` | `token` (unique), `expires_at` |

Everything else stays in `data`.

### The API contract to satisfy

Verified from the source — this is the entire surface the frontend uses:

```
GET    /entities/:entity            ?filter=<json>&sort=-created_date&limit=N
POST   /entities/:entity            body = record
PATCH  /entities/:entity/:id        body = partial
DELETE /entities/:entity/:id
POST   /entities/:entity/bulk       body = [records]          (bulkCreate)
PATCH  /entities/:entity/bulk       body = [{id, ...patch}]   (bulkUpdate)
GET    /entities/:entity/stream     SSE                        (subscribe: 2 screens)
POST   /functions/:name             body = payload
```

Filter operators in use: equality, `$in` (1 site), `$gte` (5 sites). That is all — no `$or`,
`$regex`, `$ne`, `$exists`, no count/aggregate/distinct. A ~150-line filter compiler covers it.

Response shape: **plain arrays** for `list`/`filter` (this codebase passes no options object and
calls `.map()` directly). Server must populate `id`, `created_date`, `updated_date`,
`created_by_id` on write.

### The RLS evaluator

Rules are JSON in the entity files, shaped like:

```json
{ "$or": [ { "user_condition": { "role": "admin" } },
           { "created_by_id": "{{user.id}}" } ] }
```

Compile each rule to a SQL predicate per operation (`read`, `create`, `update`, `delete`) and apply
it to every query — including creates, where `created_by_id` must be set before evaluation. Treat
the `rls` blocks in `base44/entities/*.jsonc` as the specification and write a test per entity per
role. `ENTITIES.md` has the full matrix as a starting checklist.

Do not skip this because the UI hides buttons. The UI is not the boundary.

---

## 5. Data export and migration

1. **Export records** per entity as CSV (37 entities, 36 with data). Small: 73 records across the
   16 busiest tables.
2. **Export the files** — the private objects behind every `file_uri` (certificates, form documents,
   signatures, training materials, avatars). They are not in the ZIP.
3. **Do not expect password hashes.** They are not exportable. Plan a forced password reset.
4. **Load the CSVs** into the tables above, preserving `id`, `created_date`, `updated_date`,
   `created_by_id` verbatim. Preserving ids is what keeps every relationship working without a
   remap.
5. **Watch the types** when loading: `date` is `YYYY-MM-DD`, `date-time` is ISO 8601, arrays
   (`hobbies`, `interests`, `qualified_classes`, `attendees`, `participant_ids`,
   `participant_names`) arrive JSON-encoded in CSV, and `file_url`/`file_uri` values must be
   rewritten to your object keys if the prefix changes.
6. **Verify** with a few known screens: Schedule (dates + instructor names), Timesheets (totals),
   Certifications (expiry ordering), Ledger (amounts), and one public page.

---

## 6. Ordered checklist

| # | Step | Done when |
|---|---|---|
| 1 | Write the 36 access rules as tests | Each role sees exactly what `ENTITIES.md` says, per entity |
| 2 | Build the data API + filter compiler | The existing frontend runs against it unmodified |
| 3 | Seed one entity end to end | A create, an edit and a delete round-trip through Postgres |
| 4 | Replace auth + the four emails | Sign-up, sign-in, reset and invite all complete without Base44 |
| 5 | Move storage | Upload a certificate and render it back via signed URL |
| 6 | Port the 21 functions | Public booking + invite + digest all work |
| 7 | Rebuild the 5 workflows | A cron run and a class update both produce the right email |
| 8 | Realtime (or polling) | Messages and availability update without a refresh |
| 9 | Drop or rebuild push | Workflows succeed with the push helper removed |
| 10 | Load real data | Screens match the old system record for record |

Steps 1 and 2 are the ones that decide whether this goes well. Everything after them is
mechanical.
