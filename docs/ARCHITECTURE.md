# Architecture

How the system works today, and the shape it needs to take to run outside Base44.

---

## 1. Current runtime

```
                        Browser (desktop + Android tablet)
┌───────────────────────────────────────────────────────────────────────────────┐
│  index.html → src/main.jsx                                                    │
│    ├── initOfflineSync()        src/lib/offline/sync.js                       │
│    ├── registerServiceWorker()  public/sw.js  (caches the app shell)          │
│    └── <App />                  src/App.jsx                                   │
│                                                                               │
│  src/App.jsx                                                                  │
│    AuthProvider ─ QueryClientProvider ─ Router ─ ScrollToTop ─ Toaster        │
│      ├── /login /invite /register /forgot-password /reset-password /mfa       │
│      │     wrapped in <SetupGate>  (decides if account setup is unfinished)    │
│      ├── /public/*  → PublicLayout → public marketing site (read-only)        │
│      └── everything else → <AuthenticatedApp>                                 │
│            signed out  → only the public site; staff URLs → /login            │
│            signed in   → <ProtectedRoute> → <Layout> → staff pages            │
│                                                                               │
│  Pages ──► src/lib/offline/repo.js ──► src/api/base44Client.js ──► network    │
│                 │  cache + outbox (IndexedDB)          │                      │
│                 └── falls back to device cache ────────┘                      │
└───────────────────────────────────────────────────────────────────────────────┘
                                    │ HTTPS, same origin, path /api/*
                                    ▼
┌───────────────────────────────────────────────────────────────────────────────┐
│  Base44 platform                                                              │
│    /api/apps/{id}/auth/*         sign-in, OTP, reset, MFA, OAuth              │
│    /api/apps/public/*            public settings                              │
│    entity REST API               generated from base44/entities/*.jsonc       │
│                                  + enforces the `rls` block on every request  │
│    functions/{name}              Deno; base44/functions/{name}/entry.ts       │
│    workflows                     cron / entity / app-auth triggers            │
│    storage                       private objects + signed URLs                │
│    email + push                  SendEmail, SendPushNotification              │
│    record store                  managed document database                    │
└───────────────────────────────────────────────────────────────────────────────┘
```

### The three seams that matter

**Data.** `src/lib/offline/repo.js` is the only intended path to records. It tries the server,
caches successful reads in IndexedDB, and queues writes when the network is gone. It calls
`base44.entities[entity].{list,filter,create,update,delete}` and
`base44.functions.invoke(name, payload)`.

Screens do not import the SDK. They import `base44` from **`src/lib/data.js`**, which has the same
shape but routes every entity call through the repo. That file is the data seam: replacing the
backend means rewriting `data.js` and `repo.js`, and no screen changes. Auth, functions,
integrations and users pass straight through, since a queued sign-in would be a security problem.

**Auth.** `src/lib/AuthContext.jsx` fetches public app settings, then `base44.auth.me()`, then
calls the `ensureMyProfile` function so a staff profile exists before any page renders. It keeps
the last signed-in user in `localStorage` (`howl_last_user`) so an authenticated tablet boots with
no connection, and revalidates as soon as the network returns.

**Identity.** Employee sign-in is by username, not email. `src/pages/Login.jsx` posts to the
`loginWithUsername` function, which looks the username up in `LoginAlias`, applies the `LoginGuard`
lockout, then calls the platform's own `/api/apps/{id}/auth/login` with the resolved email. The
email never reaches the browser and no password is ever checked or stored by this app. It is a
deliberately thin layer over platform auth, which is why it must be rebuilt with the auth step.

### What the seam covers, and what it does not

Covered: all 36 files that read or write records, including the cross-cutting helpers
(`lib/quotes.js`, `hooks/usePageAccess.js`, `hooks/useAvailability.js`, `components/permissions/*`).
Realtime subscriptions pass through `data.js` too, so they keep working unchanged.

Two honest limits:

- **Bulk writes are online-only.** `bulkCreate`/`bulkUpdate` are used for resequencing and
  multi-select edits, where a half-applied batch on the device is worse than a clear failure.
- **Function calls are not queued.** `data.js` passes `base44.functions.invoke` straight through.
  Most of them are auth, invitations and public-form endpoints, and replaying a sign-in from an
  outbox would be a security problem.

---

## 2. Frontend structure

```
src/
  App.jsx                  routing for both trees (public site + staff shell)
  pages/                   one file per route; public/ holds the marketing site
  components/
    Layout.jsx             staff shell: sidebar, top bar, role-aware navigation
    ProtectedRoute.jsx     auth gate; renders <Outlet/> when signed in
    SetupGate.jsx          sends accounts with unfinished setup to /welcome
    ui/                    shadcn/ui primitives (vendored, unmodified)
    <domain>/              one folder per feature area (schedule, quotes, safety, …)
  lib/
    offline/               IndexedDB cache, outbox queue, sync, service worker
    AuthContext.jsx        session + cached user
    authMfa.js             MFA routes (platform)
    authMfaFlow.js         MFA sign-in / enrolment flow (platform)
    usePageAccess.js       page-level permission checks (RolePermission)
    usePermissions.jsx     role + custom role helpers
    roles.js, pages.js     role keys and page registry
    displayName.js         preferred-name display rules
  api/base44Client.js      the SDK client
public/sw.js               app-shell cache, never caches API responses
```

Design tokens live in `src/index.css` and are mapped in `tailwind.config.js`. The staff shell
carries a `staff-shell` class that scopes dark-mode and contrast overrides; the public site is
intentionally fixed-light.

**Permissions are two-layered.** `RolePermission` records drive which pages a role may see
(`usePageAccess`), while the entity `rls` rules decide what data can actually be read or written.
The first is cosmetic, the second is security. Only the second survives a migration as a
requirement.

---

## 3. Backend structure

```
base44/
  functions/<name>/entry.ts    one HTTP handler each, Deno runtime
  shared/*.ts                  modules imported by more than one function
  entities/<Name>.jsonc        schema + defaults + rls
  workflows/<Name>.jsonc       trigger + steps (SWF-ish DSL, jq expressions)
  emails/<Name>.html           MJML or raw HTML templates
```

Every function starts with `createClientFromRequest(req)` to get a caller-scoped client, then
`base44.asServiceRole` when it must bypass the caller's access rules (admin digests, invites,
login events, rate-limit counters). `base44/shared/auth.ts` holds the shared "is this caller an
admin" guard; `base44/shared/publicGuard.ts` holds the client-key hashing and rate limiting used by
public forms and login.

The `base44:runtime` import supplies secrets; `npm:@base44/sdk@…` is a Deno-style import specifier.
Neither exists on Node. Both are mechanical changes when porting, not logic changes.

---

## 4. Target architecture (self-hosted)

```
                       Cloudflare (DNS, TLS, WAF, cache)
                                    │  Cloudflare Tunnel (outbound only, no open ports)
                                    ▼
┌───────────────────────────────────────────────────────────────────────────────┐
│  Docker host (Windows PC + Docker Desktop/WSL2, or a small Linux box)         │
│                                                                               │
│  cloudflared ──► web (Caddy/Nginx)  ──/api/*──►  api (Node/Fastify)           │
│                        │                              │                       │
│                        └── static bundle (Vite build) │                       │
│                                                       ├── PostgreSQL          │
│                                                       ├── MinIO / R2 (files)  │
│                                                       ├── SMTP provider       │
│                                                       └── scheduler (cron)    │
└───────────────────────────────────────────────────────────────────────────────┘
```

What each piece replaces:

| Today | Target |
|---|---|
| Entity REST API + `rls` enforcement | Your `api` service: one table per entity, filter compiler, RLS evaluator |
| `base44.auth.*` | Your auth library (Better Auth / Lucia / Auth.js) over the same Postgres |
| `UploadPrivateFile` + `CreateFileSignedUrl` | MinIO or R2 presigned PUT / GET |
| `SendEmail` | Your mail provider's API (Resend, Postmark, SES) |
| 21 functions | Node route handlers, same logic |
| 5 workflows | Scheduler entries + hooks in your write path |
| `subscribe()` | SSE endpoint or polling |
| `SendPushNotification` | FCM, or drop it |

See `MIGRATION_MAP.md` for the file-by-file version of this table and `SELF_HOSTING.md` for the
deployment reference.
