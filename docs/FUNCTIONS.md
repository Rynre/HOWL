# Backend Functions

21 functions in `base44/functions/<name>/entry.ts`, 1,245 lines total. Each is a single HTTP
handler: `export default async function (req) { ... return Response.json(...) }`.

Shared helpers live in `base44/shared/` and are imported by several functions:

| Module | Purpose |
|---|---|
| `auth.ts` | `authenticate()` — resolves the caller, returns 401/403 or the user |
| `publicGuard.ts` | Client-key hashing + rate limiting for unauthenticated endpoints |
| `loginGuard.ts` | Username lockout counters in `LoginGuard` |
| `employeeInvite.ts` | Invite token creation and validation |
| `employeeSetup.ts` | Setup-state helpers |
| `push.ts` | `SendPushNotification` wrapper (fails silently) |

**Porting note.** Every function needs the same four mechanical changes: Deno → Node handler,
`npm:@base44/sdk` → your client, `base44:runtime` secrets → `process.env`, and
`createClientFromRequest(req)` → your authenticated request context. The bodies are otherwise
ordinary logic. Descriptions below reflect the current implementation; each `entry.ts` is the
source of truth.

The self-hosted Express handlers for `issueFormToken`, `createCertificationInquiry`,
`getPublicCatalog`, `getPublicInstructors`, `getStaffDirectory`, `getPendingSetup`,
`getMyProfile`, `updateMyProfile`, and `ensureMyProfile` are in
`../backend/routes/functions.js`. Profile handlers persist account fields in `app_user`, username
aliases in `login_alias`, and linked staff details in `staff_profile`. In non-production mode,
the temporary local developer account is created when needed; production requests require an
authenticated `req.user`.

Account-management handlers such as `listAppUsers` and `setUserRole` remain unavailable while the
backend has no authenticated request context; do not expose persisted user records through the
current development auth bypass.

---

## Authentication & account

| Function | Auth | Purpose |
|---|---|---|
| `loginWithUsername` | public, rate-limited | Resolves `LoginAlias` → email, applies `LoginGuard` lockout, calls the platform `/auth/login`, returns an access token. Never reveals whether a username exists. **Depends on the platform auth endpoint — must be rewritten, not ported.** |
| `getEmployeeInvite` | public | Looks up an invitation by token or email. Returns `status` (valid / expired / used / missing) and `account_state` (new / unverified / verified) so the setup flow knows whether to send a code. |
| `claimEmployeeSetup` | public, token-gated | Finalises account setup: records the chosen username as a `LoginAlias`, marks the invite used. |
| `getPendingSetup` | signed-in | Tells `SetupGate` whether the current account still owes setup, so it can be sent to `/welcome`. |
| `ensureMyProfile` | signed-in | Provisions the caller's `StaffProfile` and links it to the account on first login. Called from `AuthContext` before any page renders. |
| `updateMyProfile` | signed-in | Writes the caller's own profile fields; queues name changes for admin approval rather than applying them directly. |
| `createEmployeeInvite` | admin/owner | Expires prior unused invites for the email, creates a 24-hour `EmployeeInvite`, sends the invitation email. |
| `listAppUsers` | admin/owner | Lists platform users for the permissions screens. Uses the service role. |
| `setUserRole` | admin/owner | Changes a user's app role. Guards against removing the last owner. |
| `recordLoginEvent` | workflow | Writes a `LoginEvent` row on login and signup. Called by the Staff Login Tracking workflow. |

## Public website (unauthenticated)

| Function | Auth | Purpose |
|---|---|---|
| `getPublicCatalog` | public | Returns `currently_offered` class types and active public services for the website. |
| `getPublicInstructors` | public | Returns the instructor directory shown on the public site (name, job level, bio, avatar — not contact details). |
| `createPublicBooking` | public, rate-limited | Validates and stores a `PublicBooking` from the website form. Uses a `PublicFormToken` counter per hashed client key. |
| `createCertificationInquiry` | public, rate-limited | Stores a `CertificationInquiry` from the website enquiry form. Same rate-limit pattern. |
| `issueFormToken` | public | Issues a one-time token for a public form so the submit cannot be replayed. |

## Operations

| Function | Auth | Purpose |
|---|---|---|
| `getStaffDirectory` | signed-in | Lightweight staff list (id, name, job level, active) for pickers and dropdowns, without exposing full profiles. |
| `completeScheduledClass` | signed-in | Marks a class completed and records attendance. |
| `notifyScheduleChange` | workflow | Emails (and pushes, if available) the assigned instructor when a `ScheduledClass` is created or updated. Called by the Schedule Change Notifications workflow. |
| `sendScheduleNotifications` | workflow | Daily per-staff schedule email for the next 2 days plus an admin digest. |
| `sendTrainingReminders` | workflow | Daily reminder to staff with incomplete `CourseProgress` items. |
| `checkExpiringCertifications` | workflow | Finds certifications expiring within 90 days, emails reminders at the 90/30/7-day marks and on expiry, then an admin digest. |

---

## Patterns worth preserving when porting

1. **Service role is deliberate.** `asServiceRole` is used where the caller must not be limited by
   their own rules: admin digests, invite creation, login events, rate-limit counters. Port it as an
   explicit privileged connection, not by loosening the user-facing rules.
2. **Rate limiting by hashed client key** (`publicGuard.ts`) protects the four public endpoints and
   login. Keep it; the public forms are internet-facing.
3. **Enumeration safety in `loginWithUsername`.** Every failure path returns the same shape. Do not
   "improve" the error messages during a port.
4. **Idempotent reminders.** Certification reminders track `last_reminded_date` on
   `StaffCertification` so a re-run does not double-send. Keep that field in any rebuild.
5. **Silent push.** `push.ts` returns `false` instead of throwing, so a missing push channel never
   breaks an email that would otherwise send.
