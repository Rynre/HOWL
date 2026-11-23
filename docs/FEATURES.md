# Feature Documentation

How each platform-dependent feature works today, which files it lives in, and what replaces it.
Read alongside `BASE44_DEPENDENCIES.md` (the inventory) and `MIGRATION_MAP.md` (the file map).

---

## 1. Authentication and sessions

**Flow, as built**

1. `src/pages/Login.jsx` posts `{ username, password }` to the `loginWithUsername` function.
2. That function normalises the username, checks the `LoginGuard` lockout, rate-limits by hashed
   client key, resolves `LoginAlias` → email, then calls the platform's
   `/api/apps/{id}/auth/login` with the email and password.
3. On success it returns an `access_token`; the browser stores it and `AuthContext` calls
   `auth.me()` plus the `ensureMyProfile` function, which provisions a `StaffProfile` and links it
   to the account on first login.
4. `ProtectedRoute` gates every staff route; signed-out visitors only ever see the public site.

**Why it is built this way:** the username indirection means the account email never reaches the
browser, and a wrong username is indistinguishable from a wrong password. No password is ever
checked or stored by this app — that is the platform's job.

**Also present:** register → 6-digit code → verify (`Register.jsx`), password reset
(`ForgotPassword.jsx`, `ResetPassword.jsx`), password change (`AccountSettingsCard`), MFA
(`authMfa.js`, `authMfaFlow.js`, `MfaFlow`, `MfaManage`, `MfaParts`, `/mfa` page), and an OAuth
consent screen (`OAuthConsent.jsx`).

**What replaces it**

- A password store of your own (Better Auth / Lucia / Auth.js over Postgres). `LoginAlias` and
  `LoginGuard` stay; only the "check the password" step changes.
- Session cookies or JWTs issued by your API; `AuthContext` needs its two fetches
  (`public-settings`, `auth.me`) replaced with your equivalents.
- The MFA screens can be kept if your provider supports TOTP; the two `authMfa*.js` modules are
  written against platform routes and must be rewritten.
- **Every user must set a new password.** Password hashes are not exportable.

---

## 2. Invitations and account setup

**Flow, as built**

1. An admin creates an invite (`createEmployeeInvite`) → `EmployeeInvite` row with a 24-hour token,
   prior unused invites for that email expired, and an email with the setup link sent.
2. The link lands on `/invite` (`src/pages/Invite.jsx`), which looks the token up via
   `getEmployeeInvite`.
3. `src/components/auth/EmployeeSetupFlow.jsx` walks the invitee through: verify the email
   (6-digit code, or skip if the address already has a verified login), choose a username, set a
   password, then `claimEmployeeSetup` records the `LoginAlias` and marks the invite used.
4. `SetupGate` and `getPendingSetup` catch any account that still owes setup and send it to
   `/welcome` (`EmployeeSetup.jsx`).

**What survives:** the token model, the `EmployeeInvite` and `LoginAlias` entities, the setup UI,
and the admin screens (`Invitations.jsx`).

**What must be rebuilt:** account creation, code sending and verification, and the invitation
email. The platform currently owns all three.

---

## 3. File uploads and documents

**Sites:** training materials, digital forms (signatures and documents), staff profile photo,
certification certificates, course completion certificates.

**How it works:** the browser uploads through `UploadPrivateFile`, receives a `file_uri`, and stores
that string on the record. On render, `useSignedUrl` (`src/lib/useSignedUrl.js`) exchanges the URI
for a short-lived signed URL via `CreateFileSignedUrl`, caching the result. If signing fails it
falls back to the raw value so older public URLs still render.

The self-hosted API now provides these upload/signing calls through
`backend/routes/files.js`. Files are stored in the ignored `backend/uploads/` directory; back it
up alongside the database. Set `FILE_SIGNING_SECRET` to a stable secret so existing signed links
remain valid across API restarts (stored `file_uri` values can be signed again).

**Authorization limitation:** the current self-hosted API does not authenticate requests or apply
entity `rls` rules. Signed links expire, but the signing endpoint is not identity-protected. These
routes are not a substitute for private, authenticated file access; do not expose this API to
untrusted users until server-side authentication and authorization are implemented.

Files touched: `TrainingMaterials.jsx`, `FormDialog.jsx` (×2), `PersonalDetailsForm.jsx`,
`CertFormDialog.jsx`, `CompletionFormDialog.jsx`, `useSignedUrl.js`, `selfHostedClient.js`,
`backend/routes/files.js`.

**What replaces it:** MinIO (same box) or Cloudflare R2. Presigned PUT for upload, presigned GET for
display. Keep the `file_uri` field as the object key so no schema changes are needed.

**Before you leave:** the stored objects themselves are not in the export. Download them from
storage and keep them alongside the CSV export, or the records will point at files that no longer
exist.

---

## 4. Workflows and scheduled jobs

Five definitions in `base44/workflows/*.jsonc`. All times `America/Chicago`.

| Workflow | Trigger | What it does |
|---|---|---|
| **Schedule Notifications** | daily 08:00 | Each staff member gets their shifts and classes for the next 2 days; admins get a digest. Calls `sendScheduleNotifications`. |
| **Training Reminders** | daily 08:00 | Reminds staff with incomplete `CourseProgress` items; push + email. Calls `sendTrainingReminders`. |
| **Certification Expiration Reminders** | daily 08:00 | Certifications expiring within 90 days, reminders at 90/30/7 days and on expiry, plus an admin digest. Calls `checkExpiringCertifications`. |
| **Schedule Change Notifications** | entity `ScheduledClass` on create/update | Notifies the assigned instructor by push and email. Calls `notifyScheduleChange`. |
| **Staff Login Tracking** | app-user auth: login, signup | Writes a `LoginEvent` row so Login Activity has data. Calls `recordLoginEvent`. |

**What replaces them**

- The four scheduled jobs: one scheduler (node-cron in the API process, or a `jobs` table polled
  every minute) calling the ported function. Keep the same cron strings.
- The entity trigger: a hook in your write path for `ScheduledClass` create/update, calling the
  same handler. Do not poll for changes.
- The app-auth trigger: a hook in your sign-in and sign-up handlers that writes `LoginEvent`.
  This one is easy to forget, and its absence is invisible until someone opens Login Activity and
  finds it empty.

The functions themselves are thin and port cleanly — see `FUNCTIONS.md`.

---

## 5. Email

**Sending:** `SendEmail` from the service role, 7 call sites in 5 functions (invite, schedule
digest, schedule change, certification reminders, training reminders).

**Templates in the repo:** `base44/emails/EmployeeInvite.html` and `UserInvite.html` — plain HTML
you can keep and re-render with your own variables.

**Templates NOT in the repo:** four are sent by the platform and cannot be exported — password
reset, email verification code, user invite, access approved. Rebuild all four with your auth
provider. They are the only reason a user can complete sign-up or recover an account.

**What replaces it:** your mail provider's API (Resend, Postmark, SES) behind one small
`sendEmail()` helper. Keep the existing template copy; add SPF and DKIM for your domain before
sending, or invitations will land in spam.

---

## 6. Realtime

**Sites:** `src/hooks/useAvailability.js` (availability changes) and `src/pages/Messages.jsx` (new
messages). Both call `.subscribe(cb)` and receive `{ id, type, data }` events.

**What replaces it:** an SSE endpoint per entity, or — acceptable as a first step — polling every
15–30 seconds while the screen is open. Two screens only, and both are tolerant of a delay.

Everything else in the app refreshes on navigation or after a write, so no other screen needs it.

---

## 7. Push notifications

`base44/shared/push.ts` wraps `SendPushNotification`, used by the training and schedule workflows.
It requires a native build with the platform's push credentials. It will not work after export.

**Options:** rebuild on FCM with your own Android build, or drop it and rely on the emails the same
workflows already send. The helper fails silently (`return false`), so dropping it degrades
quietly rather than erroring.

---

## 8. Offline mode

Fully custom, no platform involvement, and portable as-is.

- `src/lib/offline/db.js` — IndexedDB store: a read cache and an outbox queue.
- `src/lib/offline/repo.js` — try server, cache reads, queue writes on network failure, layer
  pending changes over cached reads so the UI shows what the user just did.
- `src/lib/offline/sync.js` — replays the queue on reconnect, retries network failures, drops
  changes the server refuses after 3 attempts, swaps local ids for real ones.
- `src/lib/offline/serviceWorker.js` + `public/sw.js` — caches the app shell (HTML, JS, CSS, fonts)
  so a tablet can open the app with no connection. Never caches API responses.
- `src/lib/AuthContext.jsx` — keeps the last signed-in user in `localStorage` and revalidates when
  the network returns.

**Coverage:** every data screen reaches the repo through `src/lib/data.js`, so cached reads and
queued writes apply app-wide. Two limits: bulk writes (`bulkCreate`, `bulkUpdate`) are online-only,
and `base44.functions.invoke` is not queued. The read cache is cleared on sign-out, so a shared
tablet does not leak one person's records to the next.

---

## 9. Public website

A separate, read-only route tree (`src/pages/public/*`, `PublicLayout`) for signed-out visitors:
home, about, classes, booking inquiry, instructor profile. It reads only through
`getPublicCatalog` and `getPublicInstructors`, and writes only through `createPublicBooking` and
`createCertificationInquiry`, both rate-limited by hashed client key via
`base44/shared/publicGuard.ts`.

This is the only part of the app that works without a session, so those four functions must keep
working unauthenticated when you port them — and `PublicService` is deliberately the one entity with
open read.
