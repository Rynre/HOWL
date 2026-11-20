# HOWL Migration Guide: PostgreSQL, Node.js/Express, Better Auth, React

This guide inventories the exported application and proposes a self-hosted rebuild. It is based
on the source in `base44/entities/`, `base44/functions/`, `base44/workflows/`, and `src/`.
Entity JSONC is authoritative for fields, required values, enums, and access rules; existing
summaries can lag behind it.

## 1. Application and migration boundary

HOWL is a React 18/Vite staff portal with a separate public marketing/booking site. It currently
uses Base44 for the document database, generated entity API and server-side record rules,
authentication, Deno function runtime, storage, email, workflow execution, realtime and push.
The client has its own IndexedDB offline cache/outbox and app-shell service worker; these can
remain, provided the replacement API preserves the current array response shapes and record
metadata.

The export does **not** contain production records, uploaded objects, user accounts/password
hashes, secrets, or the hosted workflow runtime. Export those data and files separately before
Base44 access ends. Users will need to establish new passwords.

## 2. Entities and fields

There are 37 entity definitions: 36 business entities and the platform-managed `User`. All records
have server-managed `id`, `created_date`, `updated_date`, and `created_by_id` metadata in the
current system. Preserve their values during import. Field types below are the schema types:
`text`, `number`, `boolean`, `date`, `timestamptz`, `text[]`, or `file` (stored as an object key /
URI). Optional fields are nullable unless the source declares a default. Fields marked required
are the source JSONC `required` list.

### Identity, access, and setup

| Entity | Fields (required in **bold**; enum values in braces) |
|---|---|
| `User` (platform-owned; map to Better Auth user) | **role** text `{owner, admin, instructor, user}`; preferred_name, pronouns, avatar_url, bio, display_role, custom_role_id |
| `LoginAlias` | **username**, **email**, display_name, active:boolean |
| `LoginGuard` | **username**, failed_count:number, locked_until:timestamptz, last_failure_at:timestamptz, last_ip_hash |
| `LoginEvent` | user_id, **email**, role, auth_method, event_type `{login, signup}`, **occurred_at**:timestamptz |
| `EmployeeInvite` | **token**, **email**, full_name, role `{instructor, admin, owner}`, **expires_at**:timestamptz, used_at:timestamptz, username, invited_by_name |
| `RolePermission` | **role_key**, **page_key**, can_view:boolean, can_create:boolean, can_edit:boolean, can_delete:boolean |
| `CustomRole` | **name**, **template** `{employee, admin}`, description, active:boolean |

### Staff and scheduling

| Entity | Fields (required in **bold**; enum values in braces) |
|---|---|
| `StaffProfile` | **full_name**, preferred_name, pronouns, avatar_url, employee_id, birthday:date, email, phone, department, hire_date:date, employment_status `{Full-Time, Part-Time, Per Diem, On Leave, Probation, Suspended, Terminated}`, manager, emergency_contact, **job_level** `{32 Red Cross instructor levels; see entity JSONC}`, certifications, active:boolean, user_id, about, notes, hobbies:text[], interests:text[], pay_rate:number, name_change_request, name_change_requested_at:timestamptz |
| `Availability` | **staff_id**, staff_name, user_id, **day_of_week** `{Mon, Tue, Wed, Thu, Fri, Sat, Sun}`, status `{available, unavailable, na}`, start_time, end_time, notes |
| `TimeOffRequest` | **staff_id**, **staff_name**, user_id, type `{vacation, sick, personal, unpaid, other}`, **start_date**:date, **end_date**:date, reason, status `{pending, approved, rejected}`, decided_by, decided_at:timestamptz, notes |
| `EmergencyContact` | staff_id, staff_name, **contact_name**, relationship, **phone**, email, notes |
| `ScheduledClass` | **class_type_id**, class_type_name, **instructor_id**, instructor_name, **start_time**:timestamptz, end_time:timestamptz, location (default `Main Training Center`), status `{scheduled, completed, cancelled}`, attendance_count:number, notes, quote_id |
| `Shift` | **staff_id**, **staff_name**, title, **start_time**:timestamptz, end_time:timestamptz, location, status `{scheduled, confirmed, completed, cancelled}`, notes |
| `PickupRequest` | **item_type** `{class, shift}`, **item_id**, item_title, item_start_time:timestamptz, item_location, **requester_id**, requester_name, staff_id, note, status `{pending, approved, declined}`, reviewed_by_name, reviewed_at:timestamptz |
| `CancellationRequest` | **scheduled_class_id**, **class_type_name**, class_start_time:timestamptz, instructor_id, instructor_name, requested_by_id, requested_by_name, **reason**, status `{pending, approved, denied}`, reviewed_by_name, reviewed_at:timestamptz, admin_notes |
| `Meeting` | **title**, **start_time**:timestamptz, end_time:timestamptz, location, organizer, attendees:array, status `{scheduled, completed, cancelled}`, notes |
| `TimeEntry` | **staff_id**, **staff_name**, user_id, scheduled_class_id, **clock_in**:timestamptz, clock_out:timestamptz, status `{working, on_break, on_lunch, clocked_out}`, break_start:timestamptz, break_end:timestamptz, lunch_start:timestamptz, lunch_end:timestamptz, total_break_minutes:number, total_lunch_minutes:number, approval_status `{pending, approved, rejected}`, approved_by, approved_at:timestamptz, clock_in_lat/clock_in_lng:number, clock_in_location, notes |

### Catalog, bookings, and finance

| Entity | Fields (required in **bold**; enum values in braces) |
|---|---|
| `ClassType` | **name**, description, sku, delivery_type, base_cost:number, price:number, duration_minutes:number, capacity:number, color, currently_offered:boolean, active:boolean |
| `PublicService` | **name**, description, category, price:number, duration_minutes:number, color, active:boolean, sort_order:number |
| `Quote` | booking_id, **customer_name**, **customer_email**, customer_phone, **offering_type** `{class, service}`, offering_id, offering_name, preferred_date:date, preferred_time, party_size:number, amount:number, status `{pending, approved, rejected, assigned, completed, cancelled}`, approved:boolean, assigned_to, assigned_staff_id, calendar_event_id, notes |
| `PublicBooking` | **customer_name**, **customer_email**, customer_phone, **offering_type** `{class, service}`, **offering_id**, offering_name, preferred_date:date, preferred_time, party_size:number, notes, status `{pending, quoted, confirmed, cancelled}`, quote_id, user_id, ip_hash |
| `CertificationInquiry` | **full_name**, **email**, phone, **inquiry**, add_ons, status `{new, in_progress, closed}`, user_id, ip_hash, converted_quote_id |
| `PublicFormToken` | **token**, **form**, ip_hash, **expires_at**:timestamptz, used_at:timestamptz |
| `LedgerEntry` | **type** `{income, expense}`, **amount**:number, **description**, category, scheduled_class_id, **date**:date, entered_by_name, user_id |

### Training, compliance, and safety

| Entity | Fields (required in **bold**; enum values in braces) |
|---|---|
| `TrainingItem` | **class_type_id**, class_type_name, **category** `{video, document, exam, answer_key, skill_checklist_initial, skill_checklist_final}`, **title**, description, file_url, external_url, sort_order:number, notes, active:boolean |
| `CourseProgress` | **staff_id**, **staff_name**, **class_type_id**, **class_type_name**, status `{not_started, in_progress, completed}`, notes |
| `CourseCompletion` | **staff_id**, **staff_name**, user_id, class_type_id, class_type_name, **completion_date**:date, certificate_file_url:file, notes |
| `StaffCertification` | **staff_id**, **staff_name**, user_id, **certification_name**, certification_number, issue_date:date, expiration_date:date, qualified_classes:text[] (ClassType IDs), certificate_file_url:file, last_reminded_date:date, notes |
| `DigitalForm` | **form_type** `{acknowledgment, incident_report, training_evaluation, performance_review, equipment_checkout, inspection}`, **title**, assigned_to_id, assigned_to_name, submitted_by_name, submitted_by_id, **form_date**:date, status `{draft, submitted, acknowledged, rejected}`, body, acknowledgment_statement, signature_text, signature_image_url, signed_at:timestamptz, signed_by, document_url, notes |
| `IncidentReport` | **report_type** `{incident, injury, emergency, equipment_problem}`, severity `{low, medium, high, critical}`, **date_time**:timestamptz, location, involved_persons, **description**, status `{open, in_progress, resolved, closed}`, corrective_action, follow_up_status `{none, pending, completed}`, follow_up_date:date, follow_up_notes, reported_by_name |
| `SafetyInspection` | **date**:date, **inspector_name**, area, status `{pass, needs_attention, fail}`, findings, corrective_action, follow_up_date:date, completed:boolean |
| `EmergencyProcedure` | **title**, **category** `{fire, medical, evacuation, lockdown, earthquake, other}`, description, steps, contact_name, contact_phone, file_url |
| `Equipment` | **name**, description, status `{in_storage, out}`, estimated_use_minutes:number, location, checked_out_to, notes, active:boolean |

### Communications

| Entity | Fields (required in **bold**; enum values in braces) |
|---|---|
| `Announcement` | **title**, **body**, **category** `{company, department, training, safety, policy}`, priority `{normal, important, urgent}`, requires_acknowledgment:boolean, target_audience `{all, department, role}`, target_value, created_by_name, pinned:boolean, expires_at:timestamptz |
| `AnnouncementRead` | **announcement_id**, **user_id**, **read_at**:timestamptz, user_name, acknowledged:boolean, acknowledged_at:timestamptz |
| `Conversation` | **type** `{direct, group}`, title, **participant_ids**:array, participant_names:array, last_message_preview, last_message_at:timestamptz, last_sender_name, created_by_name |
| `Message` | **conversation_id**, **sender_id**, sender_name, **body**, **sent_at**:timestamptz, read_at:timestamptz |

`number` fields represent currency, counts, durations, rates, or coordinates as indicated; use
`numeric`/`integer`/`double precision` as appropriate when normalizing. The source schema does not
declare defaults on all fields; preserve actual JSONC defaults when implementing inserts. Notable
defaults include `StaffProfile.active=true`, job level `Emergency Medical Response Instructor`,
`ClassType` base_cost/price `0`, duration `60`, capacity `12`, currently_offered `false`, and
active `true`; `PublicBooking.status=quoted`; `Quote.status=pending`; and the scheduling/training
defaults shown in their entity definitions.

## 3. Relationships

IDs are currently plain strings and are not database-enforced foreign keys. These are the intended
relationships to model with FKs where unambiguous:

| Relationship | Cardinality / notes |
|---|---|
| `User` → `StaffProfile.user_id` | One account to a staff profile (application convention; enforce unique when confirmed). |
| `CustomRole` → `User.custom_role_id` | One custom role can be assigned to many users. |
| `StaffProfile` → `Availability`, `TimeOffRequest`, `EmergencyContact`, `Shift`, `TimeEntry`, `StaffCertification`, `CourseProgress`, `CourseCompletion` | One staff profile to many records. `user_id` is also denormalized on several records. |
| `ClassType` → `ScheduledClass`, `TrainingItem`, `CourseProgress`, `CourseCompletion` | One class type to many related records. |
| `StaffCertification` ↔ `ClassType` | `qualified_classes` is a string array of class IDs; normalize to a join table. |
| `ScheduledClass` → `CancellationRequest`, `TimeEntry`, `LedgerEntry` | One scheduled class to many requests/time/ledger records. |
| `ScheduledClass.quote_id` ↔ `Quote` | Optional link; no enforced one-to-one in current data. |
| `PublicBooking` ↔ `Quote` | `PublicBooking.quote_id` and `Quote.booking_id` form a reciprocal optional link. |
| `Quote.offering_id` → `ClassType` or `PublicService` | Polymorphic by `offering_type`; use an application-validated link or normalize to separate nullable FKs. |
| `CertificationInquiry.converted_quote_id` → `Quote` | Optional conversion link. |
| `PickupRequest.item_id` → `ScheduledClass` or `Shift` | Polymorphic by `item_type`; cannot be a single conventional FK. |
| `DigitalForm.assigned_to_id` → `StaffProfile`; `submitted_by_id` → `User` | Optional assignment and submitting account. |
| `AnnouncementRead` → `Announcement`, `User` | Receipts/acknowledgments, normally unique per announcement and user. |
| `Conversation` → `Message` | One conversation to many messages. `participant_ids`/`participant_names` are arrays; normalize participants to a join table. |
| `Message.sender_id` → `User` | One user sends many messages. |
| `LedgerEntry.scheduled_class_id` → `ScheduledClass` | Optional association. |

The export does not define cascade-delete behavior. Prefer restrictive deletes or soft deletion until
retention expectations are confirmed. Keep denormalized display names for compatibility initially.

## 4. Proposed PostgreSQL schema

For the first migration, retain the Base44 record shape in JSONB while promoting fields used for
joins, filtering, sorting, uniqueness, and authorization into typed columns. This minimizes
frontend/function changes while allowing gradual normalization. Implement one table per business
entity (snake_case below), plus Better Auth's user/session/account/verification tables. Better Auth
user records replace the platform `User`; add `role`, `preferred_name`, `pronouns`, `avatar_url`,
`bio`, `display_role`, and `custom_role_id` as app user columns or an associated profile table.

Example bootstrap for entity tables (illustrative SQL; add typed columns and indexes where shown
below). The exact entity field contract remains the inventory in §2 and each JSONC source:

```sql
CREATE TABLE app_user (
  id text PRIMARY KEY,
  email text NOT NULL UNIQUE,
  name text NOT NULL,
  email_verified boolean NOT NULL DEFAULT false,
  image text,
  role text NOT NULL CHECK (role IN ('owner', 'admin', 'instructor', 'user')),
  preferred_name text,
  pronouns text,
  avatar_url text,
  bio text,
  display_role text,
  custom_role_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE staff_profile (
  id text PRIMARY KEY,
  data jsonb NOT NULL,
  created_date timestamptz NOT NULL DEFAULT now(),
  updated_date timestamptz NOT NULL DEFAULT now(),
  created_by_id text REFERENCES app_user(id),
  user_id text REFERENCES app_user(id),
  full_name text NOT NULL,
  job_level text NOT NULL
);
CREATE UNIQUE INDEX staff_profile_user_id_uq ON staff_profile(user_id)
  WHERE user_id IS NOT NULL;
CREATE INDEX staff_profile_job_level_idx ON staff_profile(job_level);

CREATE TABLE class_type (
  id text PRIMARY KEY,
  data jsonb NOT NULL,
  created_date timestamptz NOT NULL DEFAULT now(),
  updated_date timestamptz NOT NULL DEFAULT now(),
  created_by_id text REFERENCES app_user(id),
  name text NOT NULL
);

CREATE TABLE quote (
  id text PRIMARY KEY,
  data jsonb NOT NULL,
  created_date timestamptz NOT NULL DEFAULT now(),
  updated_date timestamptz NOT NULL DEFAULT now(),
  created_by_id text REFERENCES app_user(id),
  customer_name text NOT NULL,
  customer_email text NOT NULL,
  offering_type text NOT NULL CHECK (offering_type IN ('class', 'service'))
);

CREATE TABLE scheduled_class (
  id text PRIMARY KEY,
  data jsonb NOT NULL,
  created_date timestamptz NOT NULL DEFAULT now(),
  updated_date timestamptz NOT NULL DEFAULT now(),
  created_by_id text REFERENCES app_user(id),
  class_type_id text NOT NULL REFERENCES class_type(id),
  instructor_id text NOT NULL REFERENCES staff_profile(id),
  start_time timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'scheduled'
    CHECK (status IN ('scheduled', 'completed', 'cancelled')),
  quote_id text REFERENCES quote(id)
);
CREATE INDEX scheduled_class_start_idx ON scheduled_class(start_time);
CREATE INDEX scheduled_class_instructor_start_idx
  ON scheduled_class(instructor_id, start_time);
CREATE INDEX scheduled_class_data_gin ON scheduled_class USING gin(data jsonb_path_ops);
```

In the first pass, create the remaining entity tables with the common `id`, `data jsonb`,
`created_date`, `updated_date`, and `created_by_id` columns. Promote frequently filtered fields to
typed columns as needed: `Shift(start_time, staff_id, status)`, `TimeEntry(clock_in, staff_id,
user_id, approval_status)`, `LedgerEntry(date, type)`, `StaffCertification(expiration_date,
staff_id, user_id)`, `Availability(staff_id, day_of_week)`, `Message(conversation_id, sent_at)`,
`Announcement(pinned, expires_at)`, `LoginEvent(occurred_at, event_type)`, plus unique indexed
tokens in `EmployeeInvite` and `PublicFormToken`. Add JSONB GIN indexes only where query patterns
justify them.

Business entity table names: `announcement`, `announcement_read`, `availability`,
`cancellation_request`, `certification_inquiry`, `class_type`, `conversation`,
`course_completion`, `course_progress`, `custom_role`, `digital_form`, `emergency_contact`,
`emergency_procedure`, `employee_invite`, `equipment`, `incident_report`, `ledger_entry`,
`login_alias`, `login_event`, `login_guard`, `meeting`, `message`, `pickup_request`,
`public_booking`, `public_form_token`, `public_service`, `quote`, `role_permission`,
`safety_inspection`, `scheduled_class`, `shift`, `staff_certification`, `staff_profile`,
`time_entry`, `time_off_request`, `training_item`.

Add unique constraints only where justified by the application, such as `login_alias.username`,
`employee_invite.token`, `public_form_token.token`, and likely `announcement_read(announcement_id,
user_id)`. Do not assume one profile per user, one invite per email, or quote/booking one-to-one
until historical data has been checked.

Better Auth's PostgreSQL schema should be installed using its supported adapter/schema for the
selected Better Auth version. Add app-specific role/profile fields through supported additional
fields or a separate one-to-one application profile; do not replace Better Auth's password,
session, account, verification, or MFA records with the legacy `User` schema.

## 5. API functions and endpoint design

The export contains 21 Deno functions. Keep their names as Express controllers initially (for
frontend compatibility, `POST /api/functions/:name` can dispatch to them). Require authentication
and authorization on the server; do not rely on hidden UI controls.

| Function | Current access / purpose |
|---|---|
| `loginWithUsername` | Public, rate-limited; username alias lookup, lockout, password login. Replace its Base44 login proxy with Better Auth credential sign-in; preserve indistinguishable failure responses. |
| `getEmployeeInvite` | Public token/email lookup; returns invite/account setup state. |
| `claimEmployeeSetup` | Public, invite-token gated; records username alias and consumes invite. |
| `getPendingSetup` | Signed-in; reports unfinished employee setup. |
| `ensureMyProfile` | Signed-in; provisions and links the caller's staff profile. |
| `updateMyProfile` | Signed-in; updates allowed own profile fields and queues name-change requests. |
| `createEmployeeInvite` | Admin/owner; expires prior unused invite, issues 24-hour token, emails invite. |
| `listAppUsers` | Admin/owner; returns app user list. |
| `setUserRole` | Admin/owner; changes role and prevents removal of the last owner. |
| `recordLoginEvent` | Auth workflow hook; records login/signup metadata. |
| `getPublicCatalog` | Public; returns offered class types and active public services. |
| `getPublicInstructors` | Public; returns limited instructor directory data, not contact details. |
| `createPublicBooking` | Public, rate-limited; validates/stores booking inquiry. |
| `createCertificationInquiry` | Public, rate-limited; validates/stores website inquiry. |
| `issueFormToken` | Public; issues one-time public form token. |
| `getStaffDirectory` | Signed-in; limited staff picker data. |
| `completeScheduledClass` | Signed-in; completes class and records attendance. |
| `notifyScheduleChange` | Workflow hook; sends assigned instructor schedule-change notification. |
| `sendScheduleNotifications` | Scheduled job; staff next-two-days schedule and admin digest. |
| `sendTrainingReminders` | Scheduled job; reminders for incomplete course progress. |
| `checkExpiringCertifications` | Scheduled job; 90/30/7-day and expiry notices plus admin digest. |

Recommended API surface:

```text
Better Auth:       /api/auth/*
Entity data:       GET/POST /api/entities/:entity
                   PATCH/DELETE /api/entities/:entity/:id
                   POST/PATCH /api/entities/:entity/bulk
Functions:         POST /api/functions/:name
File service:      POST /api/files/presign-upload
                   POST /api/files/presign-download
Realtime:          GET /api/entities/:entity/stream (SSE) or polling
```

The existing client uses plain arrays from entity `list`/`filter`, and uses equality, `$in`, and
`$gte` filters. Preserve that contract while replacing the SDK. It expects server-populated record
metadata and opaque string IDs. Validate all request bodies against the JSONC contract and apply
RLS-equivalent predicates for reads, creates, updates, deletes, and bulk operations.

## 6. Automations, workflows, and jobs

All workflow definitions are in `base44/workflows/`. Times are America/Chicago. The actual
workflow JSONC takes precedence over conflicting summaries:

| Workflow | Actual trigger | Function and behavior |
|---|---|---|
| Schedule Notifications | Daily `0 8 * * *` | `sendScheduleNotifications`; next two days of shifts/classes and admin digest. |
| Certification Expiration Reminders | Daily `0 8 * * *` | `checkExpiringCertifications`; 90/30/7-day milestones, expiry, admin digest. |
| Training Reminders | Daily `0 9 * * *` | `sendTrainingReminders`; incomplete training reminder. Some existing docs incorrectly say 08:00. |
| Schedule Change Notifications | `ScheduledClass` create/update | `notifyScheduleChange(class_id, event_type)`; instructor notification. |
| Staff Login Tracking | App-user login/signup | `recordLoginEvent` with user/email/role/method/event/time. |

Implement three cron jobs, a transactional/outbox hook for scheduled-class create/update, and an
authentication hook for login/signup. Make job delivery idempotent (especially certification
reminders); preserve retries, timezone, and mail-failure reporting. The workflow service's retries
and runtime are not part of this export.

## 7. External integrations

| Integration | Evidence / current use | Rebuild requirement |
|---|---|---|
| Base44 auth | Password login, registration/email OTP, password reset/change, MFA, OAuth, sessions, role identity; username login proxies platform auth. | Better Auth PostgreSQL adapter; credential reset/verification flows; MFA and OAuth providers only if retained. Password hashes are unavailable, so force password setup/reset. |
| Email | Base44 `SendEmail` calls from invite, schedule, schedule-change, training, and certification functions; two templates are exported. Platform also sends reset, verify, user invite, and access-approved mail. | Mail adapter (SMTP/API), sender/domain verification, recreate platform templates and delivery behavior. |
| Private file storage | `UploadPrivateFile` and signed-download URL calls; profile photos, training files, forms/signatures, certificates. | S3-compatible MinIO or R2 with presigned upload/download. Export/copy objects separately; rewrite object keys if required. |
| Push | Base44 `SendPushNotification` from training/schedule paths, tied to native platform build. | Optional FCM/native app work; otherwise remove push and retain email. |
| Realtime | Subscriptions used by availability and messages only. | SSE/WebSocket or 15–30 second polling. |
| Public assets/fonts | Google Fonts, Base44-hosted public images, Unsplash image URLs, and static external links are present. | Copy/replace Base44-hosted assets; decide whether external image/font URLs remain acceptable. |
| Payments and standalone SMS | No Stripe SDK use/call sites or payment endpoints found. Stripe packages are listed as dependencies only. No SMS vendor integration found; SMS appears only as an auth/MFA option provided by Base44. | No payment migration indicated. If SMS MFA is required, select and configure a provider or verify Better Auth's supported method. |

## 8. Authentication, authorization, roles, and permissions

### Authentication requirements

- Staff sign in with a username; `LoginAlias` maps username to account email. Preserve generic error
  messages to prevent account enumeration, rate limits, and lockout tracking (`LoginGuard`).
- Invitations use single-use tokens expiring after 24 hours; first-login setup links account,
  username, and staff profile.
- Support session lookup, logout, registration/email verification, password reset/change, and MFA.
  Existing MFA routes are platform-specific and must be replaced.
- OAuth consent/provider screens exist. Existing documentation lists Google, Microsoft, Facebook,
  and Apple as platform-supported sign-in; confirm which providers are actually enabled before
  recreating them.
- Do not accept client-supplied role as authorization. Resolve identity and role from trusted
  server-side user data.

### Roles

The four built-in roles are `owner`, `admin`, `instructor`, and `user`. `CustomRole` has
`employee`/`admin` templates and `User.custom_role_id`, but it is not a replacement for built-in
data-access roles. `RolePermission(role_key, page_key, can_view, can_create, can_edit, can_delete)`
drives page visibility only. Enforce entity permissions separately in Express.

The shorthand below reflects the entity RLS matrix: `A` admin, `O` owner, `I` instructor, `U`
user, `self` linked user/creator, `public` unauthenticated. `R/C/U/D` are read/create/update/delete.
Where a row says “all roles,” it means all four built-in roles.

| Entity | R | C | U | D |
|---|---|---|---|---|
| Announcement | all roles | A/O | A/O | A/O |
| AnnouncementRead | A/O/self | A/O/self | A/O/self | A/O |
| Availability | all roles | A/O/self | A/O/self | A/O/self |
| CancellationRequest | A/O/self | all roles | A/O | A/O |
| CertificationInquiry | A/O | A/O | A/O | A/O |
| ClassType | all roles | A/O | A/O | A/O |
| Conversation | A/O | A/I/O | A/O/self | A/O/self |
| CourseCompletion | A/O/self | A/O | A/O | A/O |
| CourseProgress | A/I/O | A/O | A/O | A/O |
| CustomRole | all roles | A/O | A/O | A/O |
| DigitalForm | A/O/self | all roles | A/O/self | A/O |
| EmergencyContact | A/I/O | A/O | A/O | A/O |
| EmergencyProcedure | A/I/O | A/O | A/O | A/O |
| EmployeeInvite | A/O | A/O | A/O | A/O |
| Equipment | A | A | A | A |
| IncidentReport | A/I/O | A/I/O | A/O | A/O |
| LedgerEntry | A/O/self | A/O | A/O | A/O |
| LoginAlias | A/O | A/O | A/O | A/O |
| LoginEvent | A/O | A | A | A |
| LoginGuard | A/O | A/O | A/O | A/O |
| Meeting | A/I/O | A/I/O | A/I/O | A/I/O |
| Message | all roles | A/I/O | A/O/self | A/O |
| PickupRequest | A/O/self | all roles | A/O | A/O/self |
| PublicBooking | A/O | A/O | A/O | A/O |
| PublicFormToken | A/O | A/O | A/O | A/O |
| PublicService | public | A/O | A/O | A/O |
| Quote | A/O | A/O | A/O | A/O |
| RolePermission | all roles | A/O | A/O | A/O |
| SafetyInspection | A/I/O | A/I/O | A/O | A/O |
| ScheduledClass | all roles | all roles | A/O | A/O |
| Shift | all roles | all roles | A/O/self | A/O/self |
| StaffCertification | A/O/self | A/O | A/O | A/O |
| StaffProfile | all roles | A/O | A/O | A/O |
| TimeEntry | A/O/self/creator | all roles | A/O/self/creator | A/O |
| TimeOffRequest | A/O/self | A/O/self | A/O | A/O |
| TrainingItem | A/I/O | A/O | A/O | A/O |

This table summarizes intent; some rules distinguish `created_by_id` from a linked `data.user_id`.
Port each `rls` block as server-side row predicates and test every operation. In particular protect
pay rate, incident data, staff records, login audit, and the ledger. Do not copy the table alone in
place of reviewing the JSONC rules; the exact per-record expressions are in the entity files.

## 9. Environment and configuration

### Current export

No `.env` file or configured secrets were found in the repository. The frontend/platform currently
uses these values:

| Name | Current source / purpose |
|---|---|
| `VITE_BASE44_APP_ID` | Platform app identity, read by `src/lib/app-params.js`. |
| `VITE_BASE44_FUNCTIONS_VERSION` | Platform function bundle selector. |
| `VITE_BASE44_APP_BASE_URL` | Platform base URL for links/redirects. |
| URL `access_token` | Platform session token; moved into browser storage by the current app. |
| `BASE44_LEGACY_SDK_IMPORTS` | Optional Vite plugin flag; defaults false unless set to `true`. |
| `BASE44_APP_ID` | Runtime secret requested by `loginWithUsername`; supplied by Base44 runtime, not an exported secret. |

The Base44 Vite plugin also injects app values and editor/analytics hooks. None should be relied on
in the standalone deployment. Never use a `VITE_` variable for a secret.

### Proposed self-hosted variables

| Variable | Required | Purpose |
|---|---:|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string; restrict to the API service. |
| `BETTER_AUTH_SECRET` | Yes | Strong random Better Auth signing/encryption secret. |
| `BETTER_AUTH_URL` | Yes | Canonical public auth origin/base URL. |
| `APP_URL` | Yes | Public site origin for invite/reset links. |
| `VITE_API_BASE_URL` | Yes | Frontend API base; public value only. |
| `MAIL_API_KEY`, `MAIL_FROM` (or SMTP host/user/password) | For email | Mail provider credentials and verified sender. |
| `S3_ENDPOINT`, `S3_BUCKET`, `S3_KEY`, `S3_SECRET` | For file storage | MinIO/R2-compatible object store; keep credentials server-side. |
| `CLOUDFLARE_TUNNEL_TOKEN` | If using the documented tunnel deployment | Cloudflare Tunnel credential. |
| OAuth client ID/secret per provider | Optional | Only for OAuth providers kept during migration. |
| SMS provider credentials | Optional | Only if SMS MFA/verification is required and not supplied by Better Auth/provider. |

Use deployment secrets, not committed files. Back up PostgreSQL and object storage independently.

## 10. Assumptions, gaps, and migration checks

1. **No production data was included.** The current repository cannot establish row counts, actual
   nullability, duplicate values, relationship integrity, or whether the proposed unique constraints
   are safe. Export and profile all data before choosing final constraints.
2. **No user/password export.** Recreate account identities and roles from a separate roster; force
   password setup/reset. Confirm treatment of existing OAuth-linked accounts.
3. **No file objects or platform secrets.** Export files and public images separately; the record
   URIs alone are insufficient.
4. **RLS summaries are not the complete rule language.** Confirm all JSONC expressions and preserve
   creator-vs-linked-user semantics. The source access matrix describes `PublicService` as open read,
   though its entity rule configuration should be rechecked before allowing anonymous API reads.
5. **Current docs have discrepancies.** The actual `Training Reminders.jsonc` is 09:00 Chicago,
   not 08:00. The actual `Quote.jsonc` required list is `customer_name`, `customer_email`, and
   `offering_type`; `offering_id` is optional there. Use source definitions over prose summaries.
6. **Type normalization needs data inspection.** `Availability.start_time/end_time` are legacy
   strings; `Meeting.attendees`, conversation participants, and qualified class IDs are arrays;
   `Quote.offering_id` and `PickupRequest.item_id` are polymorphic. Avoid premature FKs or casts.
7. **No payment flow found.** Despite Stripe packages in `package.json`, no Stripe imports or
   call-sites were found. Public booking creates a request, not a payment.
8. **Operational behavior not exported.** Confirm scheduler retry rules, workflow failure alerts,
   auth email templates, MFA methods, OAuth providers actually enabled, retention/soft-delete policy,
   and native push requirements with the current Base44 deployment owner.
9. **Compatibility and acceptance tests.** Verify data/API parity for schedules, timesheets, ledger,
   certifications, public catalog/booking; test each entity's CRUD permission by role; test offline
   queue replay, invitation setup, login lockout, email delivery, file access, and each scheduled job.

## 11. Source inventory

- Entity and exact access definitions: `base44/entities/*.jsonc`; readable summary: `docs/ENTITIES.md`.
- Function descriptions: `docs/FUNCTIONS.md`; handlers: `base44/functions/*/entry.ts`.
- Workflow definitions and actual trigger schedule: `base44/workflows/*.jsonc`.
- Existing platform/export/deployment caveats: `docs/EXPORT_CHECKLIST.md`,
  `docs/BASE44_DEPENDENCIES.md`, `docs/FEATURES.md`, `docs/SELF_HOSTING.md`.
- Frontend/offline data flow: `docs/ARCHITECTURE.md`, `docs/MIGRATION_MAP.md`.
