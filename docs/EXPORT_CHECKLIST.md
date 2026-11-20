# HOWL — Export Checklist

What the ZIP contains, what it does not, what must be exported separately, and what still belongs
to Base44 after the download. Read this first; the other documents assume you have the code but not
the data.

> **How the export is made:** app editor → **More actions** → **Export project as ZIP** →
> **Download ZIP**. Requires edit access and a Builder plan or higher. The ZIP is the **current
> saved code**, not the last published version, and not a snapshot with data.

---

## 1. What the platform documents as included

Base44's own description of the export:

| Documented as included | Documented as excluded |
|---|---|
| Frontend code (a standard React project built with Vite) | App data (export per table as CSV) |
| Backend functions | Secrets |
| Data structure: the fields and permissions for each table | App users |
| | Version history |

Everything below reconciles that promise with what this repository actually holds.

---

## 2. Included in the ZIP

| Item | Count | Path |
|---|---|---|
| React frontend | 160 `.jsx` + 28 `.js` + 1 `.ts` | `src/` |
| Routing, layout, public site | — | `src/App.jsx`, `src/components/Layout.jsx`, `src/pages/public/` |
| Offline layer (cache, outbox, replay, service worker) | 6 files | `src/lib/offline/`, `src/lib/data.js`, `src/components/offline/`, `src/hooks/useOfflineSync.js` |
| Service worker | 1 | `public/sw.js` |
| Backend functions | 21 | `base44/functions/*/entry.ts` |
| Shared function modules | 6 | `base44/shared/*.ts` |
| Entity schemas **with access rules** | 37 | `base44/entities/*.jsonc` |
| Documentation | 8 | `docs/` (this file included) |
| Project config | — | `index.html`, `package.json`, `package-lock.json`, `vite.config.js`, `tailwind.config.js`, `postcss.config.js`, `components.json`, `jsconfig.json`, `eslint.config.js`, `.npmrc`, `.gitignore` |
| Repo-level guidance for assistants | 3 | `README.md`, `AGENTS.md`, `CLAUDE.md` |

Present in the project folder, but **not named in the platform's export documentation** — confirm
they survived the download before relying on them:

| Item | Count | Path |
|---|---|---|
| Workflow definitions | 5 | `base44/workflows/*.jsonc` |
| Email templates | 2 | `base44/emails/EmployeeInvite.html`, `UserInvite.html` |

---

## 3. Not in the ZIP

| Item | Why it is missing | Where it lives |
|---|---|---|
| Database records | Platform data, not code | Base44 database |
| App users, accounts, sessions | Platform-owned auth | Base44 App Users |
| Passwords | Not exportable, ever | Hashed on the platform |
| Roles and invitations | Stored on the user accounts | Base44 App Users |
| Uploaded files and documents | Object storage, not the repo | Base44 storage; records hold only URLs |
| Secrets and environment values | Deliberately excluded | None are set for this app today |
| Version history | Only current saved code ships | Editor history |
| Workflow runtime, schedulers, triggers | A hosted service, not a file | Base44 workflows engine |
| Platform-sent emails (reset, verify, invite, access approved) | Sent by the platform | Base44 |
| Realtime subscription service | WebSocket transport | Base44 |
| Push notification credentials and delivery | Tied to the platform's mobile build | Base44 |
| The API server that enforces the `rls` rules | Rules are config, enforcement is server-side | Base44 |
| Native iOS/Android build config | Managed by the platform | Base44 |

---

## 4. Export these separately, before access ends

| What | How | Why it matters |
|---|---|---|
| Table data, all 37 tables | Dashboard → Data, or the API, export each as CSV | The ZIP has no records. Without this the app is an empty shell |
| Uploaded files (certificate cards, signatures, procedure documents, avatars) | Download from storage before migration; the URLs in records expire or break | 6 upload fields depend on them |
| User roster (name, email, role) | Dashboard → App Users → export | You need it to recreate accounts and re-grant roles |
| Workflow definitions | Copy from `base44/workflows/` after download, or from the dashboard | Schedules and triggers will be rebuilt, but the conditions are worth keeping |
| Email template HTML | Copy from `base44/emails/` after download, or from the Emails page | Bodies are reusable with any provider |
| Public images and logo | Download from the media host | Public pages reference them by absolute URL |

---

## 5. Base44 services that still need replacing

The exported code still calls Base44. Nothing in the ZIP runs standalone.

| Service | What depends on it | Reference |
|---|---|---|
| Data API + RLS enforcement | `src/lib/data.js` → `src/lib/offline/repo.js` → `src/api/base44Client.js` | `MIGRATION_MAP.md` |
| Authentication (password, Google, Microsoft, Facebook, Apple, MFA) | 24 files, `src/lib/AuthContext.jsx`, `src/lib/authMfa*.js`, `loginWithUsername` | `FEATURES.md` §1 |
| Invitations and account setup | `EmployeeSetupFlow`, `createEmployeeInvite`, `claimEmployeeSetup` | `FEATURES.md` §2 |
| File storage and signed URLs | 6 upload sites, `src/lib/useSignedUrl.js` | `FEATURES.md` §3 |
| Workflow engine (cron, entity and login triggers) | 5 workflows calling 3 functions | `FEATURES.md` §4 |
| Email delivery | 7 send sites across 5 functions | `FEATURES.md` §5 |
| Realtime subscriptions | `Messages.jsx`, `useAvailability.js` | `FEATURES.md` §6 |
| Push notifications | `base44/shared/push.ts` | `FEATURES.md` §7 |
| Function runtime (Deno + Base44 SDK) | All 21 functions | `FUNCTIONS.md` |
| Build plugin | `@base44/vite-plugin` in `vite.config.js` | `SELF_HOSTING.md` |

The data layer is the good news: because every screen reaches records through `src/lib/data.js`,
replacing the backend is a rewrite of two files, not 36 screens.

---

## 6. Limitations and migration considerations

1. **No password survives.** Sign-in is platform-owned. Every user sets a new password on first
   login after migration.
2. **Access rules are configuration, not code.** The `rls` blocks in `base44/entities/*.jsonc` are
   enforced by Base44's server. Nothing in this repository enforces them, so a replacement API that
   ignores them silently exposes the ledger, payroll and staff directory to every logged-in user.
   This is the single biggest migration risk.
3. **The SDK expects same-origin paths.** `src/api/base44Client.js` uses `serverUrl: ''`, so it
   calls `/api/...` on whatever host serves the app. Point it at a new backend or proxy that path.
4. **Workflow definitions are data, not executables.** Even if the `.jsonc` files arrive in the ZIP,
   their schedules, connector triggers and retries were run by Base44 and must be rebuilt.
5. **Email templates are bodies only.** The four platform emails (reset, verification, invite,
   access approved) are sent by the platform and are not in this repo.
6. **Records hold file URLs, not files.** Migrating storage means rewriting those fields to new
   object keys, not just copying files.
7. **No environment variables are read by the code today.** There is no `.env` to port and no
   secret to recover; a self-hosted deployment will introduce its own (database URL, session
   secret, storage keys, mail credentials). See `SELF_HOSTING.md`.
8. **The dependency audit must be cleared before self-hosting.** The platform's last scan flags
   `zod` and `vite`; those are ordinary npm upgrades once the code is yours, but they should land
   before the first deployment.
9. **The app is offline-first by design.** Any replacement API must degrade through `repo.js`
   instead of throwing on a tablet with no signal, or the field workflow breaks.

---

## 7. Verify the download

Run these in the project root after unzipping:

```bash
npm install
npm run build                 # must succeed before anything else
ls base44/entities | wc -l    # expect 37
ls base44/functions | wc -l   # expect 21
ls base44/workflows | wc -l   # expect 5 — if empty, copy them from the dashboard
ls base44/emails              # expect 2 — if empty, copy them from the Emails page
ls docs                       # expect 8
grep -rn "BASE44-SEAM" src base44 | wc -l   # expect 11 platform seams to port
```

If `base44/workflows/` or `base44/emails/` is empty, that is the export boundary described in
section 2, not a broken download. Copy them out of the dashboard while you still have access.
