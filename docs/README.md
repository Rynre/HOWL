# HOWL — Export & Migration Documentation

This folder exists so that this project can be handed to a future developer (or an AI coding
assistant) and understood without the Base44 Builder, and eventually moved onto a self-hosted
stack (Docker + PostgreSQL + Cloudflare Tunnel) without archaeology.

It documents the system **as it is today**. It does not change any behaviour.

> Written against the code in this repository. Every number below was counted from the source,
> not estimated. If the code changes, re-check the counts.

---

## 1. What the export actually contains

The platform documents the ZIP as containing the frontend code, the backend functions and the data
structure (fields and permissions per table), and as excluding app data, secrets, app users and
version history. **`EXPORT_CHECKLIST.md` is the item-by-item version** — including what to export
separately and how to verify the download. The short form:

| Included | Not included |
|---|---|
| `src/` — all React code | Database records (exported per entity as CSV, separately) |
| `base44/entities/*.jsonc` — schemas **and** access rules | Password hashes (not exportable, ever) |
| `base44/functions/*/entry.ts` — backend function source | Uploaded files / objects in storage |
| `public/`, `index.html`, Tailwind config | Users, roles, invitations, sessions |
| `docs/`, `README.md`, `AGENTS.md`, `CLAUDE.md` | Secrets and environment values (none are set today) |
| `base44/workflows/*.jsonc`, `base44/emails/*.html` — present in the project, but not named in the platform's export docs; verify after download | The workflow runtime, schedulers, triggers; the 4 platform-sent emails |

Three consequences worth stating plainly:

1. **The frontend will not run against anything after export.** Every screen loads data through
   `src/lib/data.js` → `src/lib/offline/repo.js` → `src/api/base44Client.js`, which points at
   Base44's API on the app's own origin.
2. **Access rules are configuration, not code.** The `rls` blocks in the entity files are enforced
   by the platform's server. Nothing in this repo enforces them. A self-hosted API that ignores
   them silently exposes the ledger, payroll and staff directory to every logged-in user.
3. **No user can keep their password.** Sign-in is platform-owned. Everyone sets a new password
   on first login after migration.

---

## 2. Portability at a glance

| Area | Portable as-is? | Where to look |
|---|---|---|
| Pages, components, styling, routing | Yes — plain React 18 + Vite + Tailwind + shadcn/ui | `docs/ARCHITECTURE.md` |
| Public marketing site | Yes | `src/pages/public/` |
| Offline cache + sync queue + service worker | Yes — already custom, not platform-provided. Reaches every data screen through `src/lib/data.js` | `src/lib/offline/`, `public/sw.js` |
| Business logic inside components/hooks | Yes | everywhere in `src/` |
| Data layer (`base44.entities`) | No — needs a replacement API | `docs/MIGRATION_MAP.md` |
| Authentication, MFA, OAuth | No — platform-owned | `docs/FEATURES.md` §1 |
| Invitations | Partly — token + entity logic is yours, the account creation is not | `docs/FEATURES.md` §2 |
| File uploads + signed URLs | No | `docs/FEATURES.md` §3 |
| Backend functions (21) | Logic yes, runtime no (Deno + Base44 SDK) | `docs/FUNCTIONS.md` |
| Workflows / cron jobs (5) | No — rebuild triggers and scheduler | `docs/FEATURES.md` §4 |
| Email sending | No — swap for your own provider | `docs/FEATURES.md` §5 |
| Realtime (2 files) | No — needs SSE/WebSocket or polling | `docs/FEATURES.md` §6 |
| Push notifications | No — tied to the platform's native app | `docs/FEATURES.md` §7 |
| Row-level security (36 entities) | No — must be reimplemented, this is the main risk | `docs/ENTITIES.md` |

---

## 3. Read these in order

1. **`EXPORT_CHECKLIST.md`** — what the ZIP contains, what is missing, what to export separately.
2. **`ARCHITECTURE.md`** — how the current system fits together, and the target shape.
3. **`BASE44_DEPENDENCIES.md`** — every platform touchpoint in one list, with counts and files.
4. **`ENTITIES.md`** — all 37 entities, every field, enums, relationships, access rules.
5. **`FEATURES.md`** — auth, invitations, uploads, workflows, jobs, email, realtime, push, offline.
6. **`FUNCTIONS.md`** — the 21 backend functions and what each one does.
7. **`MIGRATION_MAP.md`** — file-by-file: keep / rewrite / delete, plus the PostgreSQL mapping.
8. **`SELF_HOSTING.md`** — reference Docker Compose, Cloudflare Tunnel, environment variables.

---

## 4. Code markers

Platform-specific code is marked in place with a comment so it is greppable:

```
// BASE44-SEAM: <what depends on the platform here>
```

Search the repo for `BASE44-SEAM` to find every place that must change. The marked seams are:

| File | Why it is a seam |
|---|---|
| `src/api/base44Client.js` | The single SDK client every data call goes through |
| `src/lib/app-params.js` | Reads `app_id`, `access_token`, `functions_version`, `app_base_url` from URL/env |
| `src/lib/AuthContext.jsx` | Session bootstrap against `/api/apps/public/...` and `auth.me()` |
| `src/lib/authMfa.js`, `src/lib/authMfaFlow.js` | MFA routes on the platform auth API |
| `src/lib/useSignedUrl.js` | `CreateFileSignedUrl` for private files |
| `vite.config.js` | The `@base44/vite-plugin` build step |
| `base44/shared/auth.ts`, `base44/shared/push.ts` | Service-role helpers used by functions |
| `base44/functions/loginWithUsername/entry.ts` | Proxies to the platform's `/auth/login` endpoint |

---

## 5. Rules for AI coding assistants

These are the invariants that keep this codebase coherent. Breaking them is what makes a
migration expensive later.

- **All record access goes through `src/lib/data.js`.** Screens import `base44` from there, not
  from `@/api/base44Client`. The shape is identical, so call sites read normally, but every read
  and write is routed through `src/lib/offline/repo.js`: server first, device cache when the
  connection is gone, writes queued for replay on reconnect. Replacing the backend means changing
  `data.js` and `repo.js` — two files, not 36. Auth, functions and integrations pass through
  untouched, because they must never be queued. Never import `@/api/base44Client` for records.
- **The entity schemas in `base44/entities/` are the data contract.** Field names, enums and
  defaults are authoritative. Do not invent fields in components.
- **IDs are opaque strings.** Never assume numeric or ordered IDs. `created_date`,
  `updated_date` and `created_by_id` are server-injected today; a replacement API must inject them
  too or date-sorted lists and "mine" filters change behaviour.
- **Access rules live in the entity files**, not in components. Hiding a button is not a
  permission. If a screen needs a new rule, change the schema, not the UI.
- **The app already works offline.** Anything that adds a network call must degrade through
  `repo.js`, not throw on a tablet with no signal.
- **`src/App.jsx` routing is hand-written.** New pages need a `<Route>`; the staff shell and the
  public site are two separate route trees in that file.

---

## 6. Recommended migration order

Cheapest-first, and ordered so each step is verifiable before the next one depends on it.

1. **Write down the access rules as tests.** 36 entities. Do this before moving data; it is the
   only failure mode that looks like success.
2. **Build the data API** — generic REST over PostgreSQL with a filter compiler and an RLS
   evaluator. Keep the response shape identical so the frontend does not change.
3. **Port `repo.js`** to the new base URL. This is a one-file change if step 2 kept the contract.
4. **Replace auth** — password store, sessions, invitations, the four emails, forced reset.
5. **Move file storage** to MinIO/R2, keep the `file_uri` field as the object key.
6. **Port the 21 functions** to Node handlers, keeping their logic.
7. **Rebuild the 5 workflows** as scheduler entries + entity hooks.
8. **Realtime** last: two files, polling is an acceptable first answer.
9. **Drop push notifications**, or rebuild them on FCM with your own Android build.

---

## 7. Current footprint (counted)

| Metric | Value |
|---|---|
| Frontend files | 160 `.jsx` + 27 `.js` under `src/` |
| Entities | 37 (36 with access rules; `User` is platform-owned) |
| Backend functions | 21, 1,245 lines total, largest 118 lines |
| Shared function modules | 6, 253 lines |
| Workflows | 5 (4 daily cron, 1 entity-triggered, plus an app-login trigger) |
| Email templates in repo | 2 (`EmployeeInvite.html`, `UserInvite.html`) |
| Entity call sites | `list` 44 · `update` 43 · `create` 29 · `filter` 21 · `delete` 18 · `bulkUpdate` 5 · `bulkCreate` 2 · `subscribe` 2 |
| Query operators used | `$in` ×1, `$gte` ×5. No `$or`, `$regex`, `$ne`, `count`, `aggregate` or `distinct` in queries |
| Auth call sites | 28 across 12 files |
| Backend invocations | 25 across 18 files, 13 distinct functions called |
| Upload sites | 6 (`UploadPrivateFile`), 1 signing helper |
| Email send sites | 7 across 5 functions |
| Live records sampled | 73 across the 16 busiest entities |

The last two rows matter most: the query surface is small enough that a compatible API is a
reasonable amount of work, and the dataset is small enough that migration is a scripted pass,
not a project.
