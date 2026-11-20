# Base44 Dependencies — Complete Inventory

Every place this project depends on the Base44 platform, in one list. This is the checklist a
migration has to work through; nothing else in the repo depends on the platform.

Legend: **Blocking** = the app does not function without a replacement. **Cosmetic** = degrades
gracefully or is unused in production.

---

## 1. Summary

| # | Dependency | Where | Blocking? |
|---|---|---|---|
| 1 | SDK client + entity REST API | `src/lib/data.js` → `src/lib/offline/repo.js` → `src/api/base44Client.js` | Yes |
| 2 | Row-level security enforcement | 36 entity `.jsonc` files | Yes (silent security failure) |
| 3 | Authentication (sessions, passwords, OTP, reset, MFA, OAuth) | 12 files | Yes |
| 4 | Platform auth HTTP routes | `src/lib/authMfa.js`, `loginWithUsername` | Yes |
| 5 | Public app settings endpoint | `src/lib/AuthContext.jsx` | Yes |
| 6 | App identity + build env values | `src/lib/app-params.js`, `vite.config.js` | Yes |
| 7 | Backend function runtime (Deno) | 21 × `base44/functions/*/entry.ts` | Yes |
| 8 | Service-role client | 21 function files | Yes |
| 9 | Secrets store (`base44:runtime`) | `loginWithUsername` | Yes |
| 10 | File storage + signed URLs | 6 upload sites, 1 signing helper | Yes |
| 11 | Email sending | 7 sites in 5 functions | Yes |
| 12 | Workflow engine (cron, entity, app-auth triggers) | 5 workflows | Yes |
| 13 | Realtime record subscriptions | 2 files | Cosmetic (degrade to polling) |
| 14 | Push notifications | `base44/shared/push.ts` | Cosmetic |
| 15 | Server-injected record fields | every entity | Yes (silent behaviour change) |
| 16 | 4 platform-sent emails | not in repo | Yes (users cannot reset/verify) |

---

## 2. Frontend

### 2.1 The SDK client

`src/api/base44Client.js` — the only SDK instance. Created with `serverUrl: ''`, so every request
is same-origin against `/api/...`. On any other host those paths do not exist.

Screens never import it. They import `base44` from `src/lib/data.js`, a drop-in façade with the
same shape that routes every entity call through `src/lib/offline/repo.js` (cache + outbox) and
passes `auth`, `functions`, `integrations`, `users` and `analytics` straight through. Swapping the
backend therefore means rewriting `data.js` and `repo.js`; no screen changes.

```js
import { createClient } from '@base44/sdk';
export const base44 = createClient({ appId, token, functionsVersion, serverUrl: '', appBaseUrl });
```

Replacement: point this module at your own API base URL and implement the same method surface
(`entities.<Name>.{list,filter,create,update,delete,bulkCreate,bulkUpdate,subscribe}`,
`functions.invoke`, `auth.*`).

### 2.2 App identity and build values

`src/lib/app-params.js` reads four values, each from a URL parameter and then from a `VITE_BASE44_*`
build variable:

| Value | URL param | Env var | Used for |
|---|---|---|---|
| App id | `app_id` | `VITE_BASE44_APP_ID` | every API path, auth routes |
| Session token | `access_token` | — (stored in `localStorage`) | `Authorization` header |
| Functions version | `functions_version` | `VITE_BASE44_FUNCTIONS_VERSION` | function invocation |
| App base URL | `app_base_url` | `VITE_BASE44_APP_BASE_URL` | absolute links, redirects |

`vite.config.js` loads `@base44/vite-plugin`, which supplies these values during build and wires
the visual-editor and analytics hooks (`visualEditAgent`, `analyticsTracker`, `hmrNotifier`,
`navigationNotifier`). Removing the plugin is required for a standalone build; nothing else in the
frontend imports it.

### 2.3 Authentication call sites

`base44.auth.*` appears 28 times across 12 files:

```
src/lib/AuthContext.jsx                    me, logout, redirectToLogin
src/lib/authMfa.js                         setToken, changePassword
src/lib/authMfaFlow.js                     loginWithProvider, setToken
src/lib/PageNotFound.jsx                   logout
src/pages/Login.jsx                        (via loginWithUsername function) + setToken
src/pages/Register.jsx                     register, verifyOtp, resendOtp
src/pages/ForgotPassword.jsx               resetPasswordRequest
src/pages/ResetPassword.jsx                resetPassword
src/pages/Invite.jsx                       (invitation entry)
src/pages/EmployeeSetup.jsx                (account setup)
src/pages/OAuthConsent.jsx                 consent screen for provider sign-in
src/components/auth/EmployeeSetupFlow.jsx  register, verifyOtp, resetPasswordRequest
src/components/profile/AccountSettingsCard.jsx  changePassword
```

Methods used: `me`, `isAuthenticated`, `setToken`, `logout`, `redirectToLogin`, `register`,
`verifyOtp`, `resendOtp`, `resetPasswordRequest`, `resetPassword`, `changePassword`,
`loginViaEmailPassword`, `loginWithProvider`.

### 2.4 Platform auth HTTP routes

These bypass the SDK and call the platform's routes directly. They are the least portable part of
the frontend:

- `src/lib/authMfa.js` → `/api/apps/{appId}/auth/{suffix}` (MFA challenge, enrol, verify, forget devices)
- `src/lib/authMfaFlow.js` → `/api/apps/{appId}/auth/mfa` (PKCE-protected MFA sign-in)
- `src/lib/AuthContext.jsx` → `/api/apps/public/prod/public-settings/by-id/{appId}`
- `base44/functions/loginWithUsername/entry.ts` → `/api/apps/{appId}/auth/login`

### 2.5 Storage calls

| File | Call |
|---|---|
| `src/components/training/TrainingMaterials.jsx` | `UploadPrivateFile` |
| `src/components/forms/FormDialog.jsx` | `UploadPrivateFile` ×2 |
| `src/components/profile/PersonalDetailsForm.jsx` | `UploadPrivateFile` |
| `src/components/certifications/CertFormDialog.jsx` | `UploadPrivateFile` |
| `src/components/certifications/CompletionFormDialog.jsx` | `UploadPrivateFile` |
| `src/lib/useSignedUrl.js` | `CreateFileSignedUrl` |

Uploads return a `file_uri` (e.g. `private/...`), stored in the record. `useSignedUrl` exchanges it
for a short-lived URL at render time and falls back to the raw value if signing fails, so legacy
public URLs still render.

### 2.6 Realtime

`src/hooks/useAvailability.js` and `src/pages/Messages.jsx` call `.subscribe(callback)` and receive
`{ id, type: 'create'|'update'|'delete', data }`. Everything else refreshes manually.

---

## 3. Backend runtime

All 21 functions share these four platform couplings. None of them is business logic.

| Coupling | Detail | Replacement |
|---|---|---|
| Runtime | Deno; `export default async function (req)`; `Response.json(...)` | Node handler (`(req, res)` or Fetch API) |
| Import specifier | `import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54'` | Your own client, plain `import` |
| Secrets | `import { secrets } from 'base44:runtime'; secrets.get('BASE44_APP_ID')` | `process.env` |
| Service role | `base44.asServiceRole` (21 files) — bypasses RLS | A privileged DB connection, used deliberately |

Service-role usage by file (all 21 call it somewhere; these are the notable ones):
`createEmployeeInvite`, `listAppUsers`, `setUserRole`, `loginWithUsername`, `recordLoginEvent`,
`checkExpiringCertifications`, `sendScheduleNotifications`, `sendTrainingReminders`,
`notifyScheduleChange`, `issueFormToken`, `createPublicBooking`, `createCertificationInquiry`,
`getPublicCatalog`, `getPublicInstructors`, `getStaffDirectory`, `getPendingSetup`,
`getEmployeeInvite`, `claimEmployeeSetup`, `ensureMyProfile`, `updateMyProfile`,
`completeScheduledClass`.

Shared modules that must port with them:

| Module | Purpose |
|---|---|
| `base44/shared/auth.ts` | Caller authentication + admin guard for functions |
| `base44/shared/publicGuard.ts` | Client-key hashing, rate limiting for public forms |
| `base44/shared/loginGuard.ts` | Username lockout counters (`LoginGuard`) |
| `base44/shared/employeeInvite.ts` | Invite token creation/validation |
| `base44/shared/employeeSetup.ts` | Setup-state helpers |
| `base44/shared/push.ts` | `SendPushNotification` wrapper |

---

## 4. Platform services

### 4.1 Entities and access rules

37 schemas in `base44/entities/`. The platform generates a REST API per entity and enforces the
`rls` block server-side on every request. The rules are data in this repo but enforcement is not —
this is the single highest-risk dependency. See `ENTITIES.md` for the full rule matrix.

Query surface actually used by the app (verified): `list`, `filter`, `create`, `update`, `delete`,
`bulkCreate`, `bulkUpdate`, `subscribe`. No `count`, `aggregate` or `distinct` anywhere. Operators:
`$in` once, `$gte` five times. This is why a compatible API is feasible.

### 4.2 Workflows

5 definitions in `base44/workflows/`. See `FEATURES.md` §4 for trigger-by-trigger detail.

| Workflow | Trigger | Calls |
|---|---|---|
| Schedule Notifications | cron `0 8 * * *` America/Chicago | `sendScheduleNotifications` |
| Training Reminders | cron `0 8 * * *` America/Chicago | `sendTrainingReminders` |
| Certification Expiration Reminders | cron `0 8 * * *` America/Chicago | `checkExpiringCertifications` |
| Schedule Change Notifications | entity `ScheduledClass` create/update | `notifyScheduleChange` |
| Staff Login Tracking | app-user auth: login, signup | `recordLoginEvent` |

### 4.3 Email

`SendEmail` from `base44.asServiceRole.integrations.Core`:

| Function | Sends |
|---|---|
| `createEmployeeInvite` | invitation link (template `EmployeeInvite`) |
| `sendScheduleNotifications` | per-staff schedule + admin digest |
| `notifyScheduleChange` | schedule change alert |
| `checkExpiringCertifications` | expiry reminders + admin digest |
| `sendTrainingReminders` | training reminders |

Two templates live in the repo (`base44/emails/EmployeeInvite.html`, `UserInvite.html`). Four more
are sent by the platform and are **not** in the repo: password reset, email verification code,
user invite, access approved. Those must be rebuilt with your auth provider.

### 4.4 Storage, push

- Storage: private object store + signed URLs. No object listing, no public bucket.
- Push: `SendPushNotification`, requires a native build with platform push credentials. Will not
  work outside Base44. See `FEATURES.md` §7.

---

## 5. Implicit dependencies (the ones that bite)

1. **Server-injected fields.** `created_date`, `updated_date`, `created_by_id` are added by the
   platform. Code sorts by `-created_date` and filters on `created_by_id`. A replacement must
   populate them or lists and "mine" filters silently change.
2. **Opaque string ids.** 24-character hex-ish ids. Never assume ordering or numeric form.
3. **Array-shaped responses.** Calls in this codebase pass no options object and are treated as
   returning plain arrays. Keep that shape or every `.map()` breaks.
4. **`rls` is enforced by the server, not the app.** Deleting the rules from the schemas during a
   migration removes the only record of intended access.
5. **Role names are data.** `User.role` is `owner | admin | instructor | user` and appears in every
   `rls` rule. Renaming roles means rewriting 36 rule sets.
6. **The username login is a proxy.** It resolves a `LoginAlias` to an email and delegates the
   password check to the platform. Self-hosting requires a real password store here.
7. **No password hashes are exportable.** Every user must set a new password after migration.
8. **The public site reads through the same SDK** (`getPublicCatalog`, `getPublicInstructors`) and
   expects those functions to run unauthenticated.

---

## 6. Regenerate this inventory

```bash
# SDK surface used by the frontend
grep -rho "base44\.entities\.[A-Za-z]*\.[a-zA-Z]*" src | sed 's/.*\.//' | sort | uniq -c
grep -rho "base44\.auth\.[a-zA-Z]*" src | sort | uniq -c
grep -rho "invoke('[a-zA-Z]*'" src | sort | uniq -c

# Files that must change
grep -rl "base44\." src | sort
grep -rl "asServiceRole\|createClientFromRequest\|base44:runtime" base44 | sort

# Seams marked in the code
grep -rn "BASE44-SEAM" src base44
```
