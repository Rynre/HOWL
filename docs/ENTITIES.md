# Entities — Fields, Enums, Relationships, Access

All 37 schemas live in `base44/entities/<Name>.jsonc`. That file is the data contract: field names,
types, defaults and access rules. This document is a readable index of them; if the two disagree,
the `.jsonc` wins.

---

## Conventions

**Built-in fields on every record** (added by the platform, never declared in a schema):

| Field | Type | Note |
|---|---|---|
| `id` | string | Opaque 24-char id. Never assume order or numeric form. |
| `created_date` | date-time | Server-set on create. Sort key for almost every list. |
| `updated_date` | date-time | Server-set on update. |
| `created_by_id` | string | Id of the user who created the record. Used by "self" access rules. |

**Types** are `string`, `number`, `boolean`, `array`. Formats shown where declared:
`date` (YYYY-MM-DD), `date-time` (ISO), `email`, `file` (a `file_uri` from private storage).

**Relationships** are plain id strings with no foreign keys. `→ Name` means the field holds
`Name.id`. Many records also store a denormalised label (`class_type_name`, `instructor_name`,
`staff_name`) so screens render without a second query — keep both in sync when writing.

**Access notation:** `read admin/instructor/owner/user` lists the roles allowed. `+self` means the
creator or the linked user (`data.user_id`) is also allowed. Roles are `owner`, `admin`,
`instructor`, `user`. Rules are enforced server-side by the platform and are **not** in the code.

---

## Access matrix

| Entity | Read | Create | Update | Delete |
|---|---|---|---|---|
| Announcement | admin, instructor, owner, user | admin, owner | admin, owner | admin, owner |
| AnnouncementRead | admin, owner, +self | admin, owner, +self | admin, owner, +self | admin, owner |
| Availability | admin, instructor, owner, user | admin, owner, +self | admin, owner, +self | admin, owner, +self |
| CancellationRequest | admin, owner, +self | admin, instructor, owner, user | admin, owner | admin, owner |
| CertificationInquiry | admin, owner | admin, owner | admin, owner | admin, owner |
| ClassType | admin, instructor, owner, user | admin, owner | admin, owner | admin, owner |
| Conversation | admin, owner | admin, instructor, owner | admin, owner, +self | admin, owner, +self |
| CourseCompletion | admin, owner, +self | admin, owner | admin, owner | admin, owner |
| CourseProgress | admin, instructor, owner | admin, owner | admin, owner | admin, owner |
| CustomRole | admin, instructor, owner, user | admin, owner | admin, owner | admin, owner |
| DigitalForm | admin, owner, +self | admin, instructor, owner, user | admin, owner, +self | admin, owner |
| EmergencyContact | admin, instructor, owner | admin, owner | admin, owner | admin, owner |
| EmergencyProcedure | admin, instructor, owner | admin, owner | admin, owner | admin, owner |
| EmployeeInvite | admin, owner | admin, owner | admin, owner | admin, owner |
| Equipment | admin | admin | admin | admin |
| IncidentReport | admin, instructor, owner | admin, instructor, owner | admin, owner | admin, owner |
| LedgerEntry | admin, owner, +self | admin, owner | admin, owner | admin, owner |
| LoginAlias | admin, owner | admin, owner | admin, owner | admin, owner |
| LoginEvent | admin, owner | admin | admin | admin |
| LoginGuard | admin, owner | admin, owner | admin, owner | admin, owner |
| Meeting | admin, instructor, owner | admin, instructor, owner | admin, instructor, owner | admin, instructor, owner |
| Message | admin, instructor, owner, user | admin, instructor, owner | admin, owner, +self | admin, owner |
| PickupRequest | admin, owner, +self | admin, instructor, owner, user | admin, owner | admin, owner, +self |
| PublicBooking | admin, owner | admin, owner | admin, owner | admin, owner |
| PublicFormToken | admin, owner | admin, owner | admin, owner | admin, owner |
| PublicService | **open** | admin, owner | admin, owner | admin, owner |
| Quote | admin, owner | admin, owner | admin, owner | admin, owner |
| RolePermission | admin, instructor, owner, user | admin, owner | admin, owner | admin, owner |
| SafetyInspection | admin, instructor, owner | admin, instructor, owner | admin, owner | admin, owner |
| ScheduledClass | admin, instructor, owner, user | admin, instructor, owner, user | admin, owner | admin, owner |
| Shift | admin, instructor, owner, user | admin, instructor, owner, user | admin, owner, +self | admin, owner, +self |
| StaffCertification | admin, owner, +self | admin, owner | admin, owner | admin, owner |
| StaffProfile | admin, instructor, owner, user | admin, owner | admin, owner | admin, owner |
| TimeEntry | admin, owner, +self | admin, instructor, owner, user | admin, owner, +self | admin, owner |
| TimeOffRequest | admin, owner, +self | admin, owner, +self | admin, owner | admin, owner |
| TrainingItem | admin, instructor, owner | admin, owner | admin, owner | admin, owner |
| User | platform-managed | — | — | — |

Two notes that matter for a rebuild:

- `PublicService` is the only entity with open read, because the public website lists services to
  signed-out visitors. Everything else requires a session.
- `Equipment` and `LoginEvent` are admin-only in every direction, including read.
- `User` is the platform's own table. `role` is `owner | admin | instructor | user`, plus optional
  profile fields (`preferred_name`, `pronouns`, `avatar_url`, `bio`, `display_role`,
  `custom_role_id`). Users cannot be created through the API; they join by invitation.

---

## Access & identity (7)

### `User` — the platform account
Required: `role`. Fields: `role` enum (owner, admin, instructor, user), `preferred_name`,
`pronouns`, `avatar_url`, `bio`, `display_role`, `custom_role_id` → CustomRole.
Not creatable via API. Custom fields are written by `ensureMyProfile` and `updateMyProfile`.

### `LoginAlias` — username to email mapping
Required: `username`, `email`. Fields: `username`, `email`, `display_name`, `active` (boolean).
Lets staff sign in with a username; the email never reaches the browser. Admin-only.

### `LoginGuard` — lockout counters
Required: `username`. Fields: `username`, `failed_count` (number), `locked_until` (date-time),
`last_failure_at` (date-time), `last_ip_hash`. Written by `loginWithUsername` and
`base44/shared/loginGuard.ts`.

### `LoginEvent` — sign-in audit trail
Required: `email`, `occurred_at`. Fields: `user_id`, `email`, `role`, `auth_method`,
`event_type` enum (login, signup), `occurred_at`. Written by the **Staff Login Tracking** workflow.
Admin-only, including read.

### `EmployeeInvite` — invitation token
Required: `token`, `email`, `expires_at`. Fields: `token`, `email`, `full_name`,
`role` enum (instructor, admin, owner), `expires_at`, `used_at`, `username`,
`invited_by_name`. 24-hour lifetime, created by `createEmployeeInvite`, claimed by
`claimEmployeeSetup`.

### `RolePermission` — page-level permissions
Required: `role_key`, `page_key`. Fields: `role_key`, `page_key`, `can_view`, `can_create`,
`can_edit`, `can_delete` (all boolean). Drives navigation and page gating via `usePageAccess`.
This is UI-level only; data access is the entity rules above.

### `CustomRole` — role templates
Required: `name`, `template`. Fields: `name`, `template` enum (employee, admin), `description`,
`active`. Referenced by `User.custom_role_id`.

---

## Staff (4)

### `StaffProfile` — the employee record
Required: `full_name`, `job_level`. Fields: `full_name`, `preferred_name`, `pronouns`,
`avatar_url` (file), `employee_id`, `birthday` (date), `email`, `phone`, `department`,
`hire_date` (date), `employment_status` enum (Full-Time, Part-Time, Per Diem, On Leave, Probation,
Suspended, Terminated), `manager`, `emergency_contact`, `job_level` enum (**32 Red Cross instructor
levels**, from `Emergency Medical Response Instructor` through `… Trainer Educator` across eight
programmes), `certifications`, `active`, `user_id` → User, `about`, `notes`, `hobbies` (array),
`interests` (array), `pay_rate` (number, USD/hour), `name_change_request`,
`name_change_requested_at`.
Created automatically on first login by `ensureMyProfile`.

### `Availability` — weekly availability
Required: `staff_id`, `day_of_week`. Fields: `staff_id` → StaffProfile, `staff_name`, `user_id`,
`day_of_week` enum (Mon…Sun), `status` enum (available, unavailable, na),
`start_time`/`end_time` (legacy free text), `notes`. One row per staff member per day.

### `TimeOffRequest` — leave request
Required: `staff_id`, `staff_name`, `start_date`, `end_date`. Fields: `user_id`,
`type` enum (vacation, sick, personal, unpaid, other), `start_date`, `end_date`, `reason`,
`status` enum (pending, approved, rejected), `decided_by`, `decided_at`, `notes`.

### `EmergencyContact` — staff emergency contact
Required: `contact_name`, `phone`. Fields: `staff_id` → StaffProfile, `staff_name`, `contact_name`,
`relationship`, `phone`, `email`, `notes`.

---

## Scheduling (5)

### `ScheduledClass` — a class on the calendar
Required: `class_type_id`, `instructor_id`, `start_time`. Fields: `class_type_id` → ClassType,
`class_type_name`, `instructor_id` → StaffProfile, `instructor_name`, `start_time`, `end_time`,
`location` (default "Main Training Center"), `status` enum (scheduled, completed, cancelled),
`attendance_count` (number), `notes`, `quote_id` → Quote.

In the self-hosted schema, unassigned classes and shifts store a null staff relation; the entity
API serializes that null back to the `unassigned` sentinel used by the schedule UI.
Triggers the **Schedule Change Notifications** workflow on create and update.

### `Shift` — a staff shift
Required: `staff_id`, `staff_name`, `start_time`. Fields: `staff_id` → StaffProfile, `staff_name`,
`title`, `start_time`, `end_time`, `location`, `status` enum (scheduled, confirmed, completed,
cancelled), `notes`. Staff may create their own; creator can edit and delete their own.

### `PickupRequest` — offer to take an unassigned item
Required: `item_type`, `item_id`, `requester_id`. Fields: `item_type` enum (class, shift),
`item_id` → ScheduledClass or Shift, `item_title`, `item_start_time`, `item_location`,
`requester_id` → StaffProfile, `requester_name`, `staff_id`, `note`,
`status` enum (pending, approved, declined), `reviewed_by_name`, `reviewed_at`.

### `CancellationRequest` — instructor asks to cancel
Required: `scheduled_class_id`, `class_type_name`, `reason`. Fields: `scheduled_class_id` →
ScheduledClass, `class_type_name`, `class_start_time`, `instructor_id`, `instructor_name`,
`requested_by_id`, `requested_by_name`, `reason`, `status` enum (pending, approved, denied),
`reviewed_by_name`, `reviewed_at`, `admin_notes`.

### `Meeting` — internal meeting
Required: `title`, `start_time`. Fields: `title`, `start_time`, `end_time`, `location`,
`organizer`, `attendees` (array), `status` enum (scheduled, completed, cancelled), `notes`.

---

## Time & payroll (1)

### `TimeEntry` — clock in / out
Required: `staff_id`, `staff_name`, `clock_in`. Fields: `staff_id` → StaffProfile, `staff_name`,
`user_id`, `scheduled_class_id` → ScheduledClass, `clock_in`, `clock_out`,
`status` enum (working, on_break, on_lunch, clocked_out), `break_start`, `break_end`,
`lunch_start`, `lunch_end`, `total_break_minutes`, `total_lunch_minutes`,
`approval_status` enum (pending, approved, rejected), `approved_by`, `approved_at`,
`clock_in_lat`, `clock_in_lng`, `clock_in_location`, `notes`.
Staff read and update their own entries; only admins delete.

---

## Finance (1)

### `LedgerEntry` — income and expense
Required: `type`, `amount`, `description`, `date`. Fields: `type` enum (income, expense),
`amount` (number), `description`, `category` (free text, default "Class Revenue"),
`scheduled_class_id` → ScheduledClass, `date`, `entered_by_name`, `user_id`.
Admin and owner only, except the linked user's own entries.

---

## Catalog & quoting (6)

### `ClassType` — course catalogue
Required: `name`. Fields: `name`, `description`, `sku`, `delivery_type`, `base_cost` (Red Cross
price), `price` (your price), `duration_minutes`, `capacity`, `color` (calendar colour),
`currently_offered` (boolean — controls public website visibility), `active`.

### `PublicService` — services offered publicly
Required: `name`. Fields: `name`, `description`, `category`, `price`, `duration_minutes`, `color`,
`active`, `sort_order`. The only entity with open read.

### `Quote` — internal quote for a booking
Required: `customer_name`, `customer_email`, `offering_type`. Fields: `booking_id` → PublicBooking,
`customer_name`, `customer_email`, `customer_phone`, `offering_type` enum (class, service),
`offering_id` → ClassType or PublicService, `offering_name`, `preferred_date`, `preferred_time`,
`party_size`, `amount`, `status` enum (pending, approved, rejected, assigned, completed,
cancelled), `approved`, `assigned_to`, `assigned_staff_id`, `calendar_event_id`, `notes`.

### `PublicBooking` — customer request from the website
Required: `customer_name`, `customer_email`, `offering_type`, `offering_id`. Fields:
`customer_phone`, `offering_type` enum (class, service), `offering_id`, `offering_name`,
`preferred_date`, `preferred_time`, `party_size`, `notes`,
`status` enum (pending, quoted, confirmed, cancelled), `quote_id` → Quote, `user_id`, `ip_hash`.
Created by `createPublicBooking` with rate limiting.

### `CertificationInquiry` — website enquiry
Required: `full_name`, `email`, `inquiry`. Fields: `phone`, `inquiry`, `add_ons`,
`status` enum (new, in_progress, closed), `user_id`, `ip_hash`, `converted_quote_id` → Quote.
Created by `createCertificationInquiry`.

### `PublicFormToken` — one-time token for public forms and login rate limiting
Required: `token`, `form`, `expires_at`. Fields: `token`, `form` (e.g. `login_attempt`,
`public_booking`), `ip_hash`, `expires_at`, `used_at`.

---

## Training & certification (4)

### `TrainingItem` — course material
Required: `class_type_id`, `category`, `title`. Fields: `class_type_id` → ClassType,
`class_type_name`, `title`, `description`,
`category` enum (video, document, exam, answer_key, skill_checklist_initial, skill_checklist_final),
`file_url` (file), `external_url`, `sort_order`, `notes`, `active`.

### `CourseProgress` — per-staff course status
Required: `staff_id`, `staff_name`, `class_type_id`, `class_type_name`. Fields: `staff_id` →
StaffProfile, `staff_name`, `class_type_id` → ClassType, `class_type_name`,
`status` enum (not_started, in_progress, completed), `notes`.

### `CourseCompletion` — completed course with certificate
Required: `staff_id`, `staff_name`, `completion_date`. Fields: `user_id`, `class_type_id` →
ClassType, `class_type_name`, `completion_date`, `certificate_file_url` (file), `notes`.

### `StaffCertification` — instructor certification
Required: `staff_id`, `staff_name`, `certification_name`. Fields: `user_id`,
`certification_name`, `certification_number`, `issue_date`, `expiration_date`,
`qualified_classes` (array of ClassType ids), `certificate_file_url` (file),
`last_reminded_date`, `notes`. Drives **Certification Expiration Reminders**.

---

## Safety & forms (5)

### `DigitalForm` — acknowledgments, reviews, inspections
Required: `form_type`, `title`, `form_date`. Fields:
`form_type` enum (acknowledgment, incident_report, training_evaluation, performance_review,
equipment_checkout, inspection), `title`, `assigned_to_id` → StaffProfile, `assigned_to_name`,
`submitted_by_name`, `submitted_by_id` → User, `form_date`,
`status` enum (draft, submitted, acknowledged, rejected), `body`, `acknowledgment_statement`,
`signature_text`, `signature_image_url` (file), `signed_at`, `signed_by`, `document_url` (file),
`notes`.

### `IncidentReport` — incident / injury report
Required: `report_type`, `date_time`, `description`. Fields:
`report_type` enum (incident, injury, emergency, equipment_problem),
`severity` enum (low, medium, high, critical), `date_time`, `location`, `involved_persons`,
`description`, `status` enum (open, in_progress, resolved, closed), `corrective_action`,
`follow_up_status` enum (none, pending, completed), `follow_up_date`, `follow_up_notes`,
`reported_by_name`.

### `SafetyInspection` — facility inspection
Required: `date`, `inspector_name`. Fields: `date`, `inspector_name`, `area`,
`status` enum (pass, needs_attention, fail), `findings`, `corrective_action`, `follow_up_date`,
`completed`.

### `EmergencyProcedure` — emergency playbook
Required: `title`, `category`. Fields: `title`,
`category` enum (fire, medical, evacuation, lockdown, earthquake, other), `description`, `steps`,
`contact_name`, `contact_phone`, `file_url` (file).

### `Equipment` — equipment inventory
Required: `name`. Fields: `name`, `description`, `status` enum (in_storage, out),
`estimated_use_minutes`, `location`, `checked_out_to`, `notes`, `active`. Admin-only everywhere.

---

## Communications (4)

### `Announcement` — staff announcement
Required: `title`, `body`, `category`. Fields: `title`, `body`,
`category` enum (company, department, training, safety, policy),
`priority` enum (normal, important, urgent), `requires_acknowledgment` (boolean),
`target_audience` enum (all, department, role), `target_value`, `created_by_name`, `pinned`,
`expires_at`.

### `AnnouncementRead` — read / acknowledgment receipt
Required: `announcement_id`, `user_id`, `read_at`. Fields: `announcement_id` → Announcement,
`user_id` → User, `user_name`, `read_at`, `acknowledged`, `acknowledged_at`.

### `Conversation` — message thread
Required: `type`, `participant_ids`. Fields: `type` enum (direct, group), `title`,
`participant_ids` (array of User ids), `participant_names` (array), `last_message_preview`,
`last_message_at`, `last_sender_name`, `created_by_name`.

### `Message` — one message
Required: `conversation_id`, `sender_id`, `body`, `sent_at`. Fields: `conversation_id` →
Conversation, `sender_id` → User, `sender_name`, `body`, `sent_at`, `read_at`.

---

## Relationship graph

```
User ──1:1── StaffProfile ──1:N── Availability
                     │             TimeEntry ──N:1── ScheduledClass
                     │             TimeOffRequest
                     │             EmergencyContact
                     │             StaffCertification ──N:M── ClassType (qualified_classes)
                     │             CourseProgress ──N:1── ClassType
                     │             CourseCompletion ──N:1── ClassType
                     │
ClassType ──1:N── ScheduledClass ──1:N── CancellationRequest
    │                  │
    │                  └──N:1── Quote ──1:1── PublicBooking
    └──1:N── TrainingItem

Shift ──┐
        ├── PickupRequest (item_type: class | shift)
ScheduledClass ──┘

Conversation ──1:N── Message
Announcement ──1:N── AnnouncementRead

CertificationInquiry ──1:1── Quote (converted_quote_id)
DigitalForm ──N:1── StaffProfile (assigned_to_id) / User (submitted_by_id)
```

Cardinality is by convention only: nothing in the database enforces it, and there are no cascade
deletes. Deleting a staff profile leaves its time entries, certifications and availability rows
pointing at a missing id — which is why deletion is admin-only on those entities.
