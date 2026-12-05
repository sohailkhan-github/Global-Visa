# VisaFlow — Worldwide Visa Processing System

VisaFlow is a full-stack, policy-driven visa application platform. Destination
countries define their own requirements, form fields, document slots and fees in
the database, and the API + React client render and validate those forms without
any code changes per country.

> **Demo project.** Payments use a sandbox gateway (no real money moves),
> documents are stored on local disk, and several production concerns are
> intentionally out of scope. See [Production caveats](#production-caveats)
> before deploying anywhere real.

---

## Contents

- [What it does](#what-it-does)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Quick start](#quick-start)
- [Demo accounts](#demo-accounts)
- [How the policy engine works](#how-the-policy-engine-works)
- [Application lifecycle](#application-lifecycle)
- [Payment gateway](#payment-gateway)
- [Email notifications](#email-notifications)
- [API overview](#api-overview)
- [Database overview](#database-overview)
- [Security notes](#security-notes)
- [Scripts](#scripts)
- [Production caveats](#production-caveats)
- [Troubleshooting](#troubleshooting)

---

## What it does

**Applicants**

- Search and filter visa routes by destination, nationality, visa type and text.
- See eligibility (eligible / eTA / not eligible), fees, processing times,
  required documents and notes for each route.
- Complete a dynamically rendered application form with conditional fields,
  save drafts, upload documents, pay the fee by credit card, debit card,
  net banking or UPI, submit and track status.
- View a timeline of every status change and download their own documents.
- Receive an email whenever their application changes status.

**Agents and admins**

- Dashboard with application/revenue counters, status breakdown, recent
  applications and top destinations.
- Review queue with status, country, assignment and free-text filters.
- Open an application, inspect answers and documents, verify/reject documents,
  assign an agent and move the application through the status machine.
- Every status change emails the customer, admins, internal sub-users and the
  central routing mailbox, with delivery history and resend controls on the
  application detail page.
- Admins can author visa policies (eligibility rules, fees, processing times)
  with a live form preview, and manage countries.
- Each visa policy can carry a marketing flyer image (JPEG, PNG or WebP), shown
  on the visa card, detail page and admin catalogue.
- A full operations workspace covers the dashboard, countries, visa categories,
  requirements & documents, fees & pricing, workflow builder, content,
  translations, users & permissions, notifications, reports and system settings.
- Content management supports draft → review → approve → publish, scheduled
  publication, country and locale variants, desktop/mobile previews, version
  history with rollback, and granular edit/approve/publish/translate
  permissions. Published entries appear on the public portal immediately.

---

## Tech stack

| Layer      | Technology                                                              |
| ---------- | ----------------------------------------------------------------------- |
| Frontend   | React 19, React Router 7, Vite, Tailwind CSS 3, lucide-react            |
| Backend    | Node.js, Express 5, ES modules, modular MVC                             |
| Database   | PostgreSQL 16+, `pg`, JSONB policy storage                              |
| Validation | Zod 4 (request schemas + dynamically generated form schemas)            |
| Auth       | JWT access token + rotating hashed refresh token in an httpOnly cookie  |
| Payments   | Provider-agnostic sandbox gateway: cards, net banking, UPI             |
| Email      | Provider-agnostic transport: structured `log` (dev) or SMTP via nodemailer |
| Uploads    | Multer, MIME/size checks per policy document slot, random stored names  |
| Flyers     | One image per visa policy, image-only upload, public read endpoint      |
| Dev DB     | `embedded-postgres` (no Docker required) or the included Docker Compose |

The repo is an npm-workspaces monorepo: `server` and `client`.

---

## Project structure

```text
.
├── client/                     React + Vite frontend
│   ├── src/
│   │   ├── components/         DynamicFormRenderer, VisaFinder, FileDropzone, ...
│   │   ├── contexts/           Auth + Toast providers
│   │   ├── layouts/            AppLayout, AdminLayout
│   │   ├── lib/                API client, validation mirror, formatting
│   │   └── pages/              public, applicant and admin screens
│   └── vite.config.js          Dev proxy → http://localhost:4000
├── server/                     Express API
│   ├── src/
│   │   ├── config/             env + pg pool
│   │   ├── db/                 schema.sql, migrate, seed, embedded Postgres
│   │   ├── middleware/         auth/RBAC, validation, upload, rate limits
│   │   ├── modules/            auth, countries, policies, applications, payments, notifications, admin
│   │   ├── services/           policy engine, status machine
│   │   └── utils/              errors, JWT, passwords, files, IDs
│   ├── uploads/                Local document storage (git-ignored)
│   └── .env.example
├── docker-compose.yml          PostgreSQL 16 + optional Adminer
└── package.json                Workspace scripts
```

---

## Quick start

### Prerequisites

- Node.js **20.19+** (tested on Node 26) and npm 10+.
- Either Docker **or** the bundled `embedded-postgres` dev dependency (installed
  by `npm install`).

### 1. Install dependencies

```bash
npm install
```

### 2. Configure the API

```bash
# macOS / Linux
cp server/.env.example server/.env

# Windows PowerShell
Copy-Item server/.env.example server/.env
```

The defaults match the local database below. At minimum, replace
`JWT_ACCESS_SECRET` with a long random value before sharing or deploying.

### 3. Start PostgreSQL

**Option A — embedded PostgreSQL (no Docker):**

```bash
npm run db:embedded
```

This creates a real PostgreSQL cluster in `server/.pgdata/` on port `5432`
(user `visaflow`, password `visaflow_dev`, database `visaflow`) and keeps running
until you press `Ctrl+C`.

**Option B — Docker Compose:**

```bash
docker compose up -d db
```

The connection string is the same either way.

### 4. Create the schema and seed demo data

In a second terminal:

```bash
npm run db:migrate
npm run db:seed
```

`db:reset` runs both and recreates the schema from scratch.

### 5. Run the app

```bash
npm run dev
```

- Web app: <http://localhost:5173>
- API: <http://localhost:4000/api>
- Health check: <http://localhost:4000/api/health>

`npm run dev` starts the API (`node --watch`) and the Vite dev server together.
The Vite dev server proxies `/api` and `/uploads` to port 4000.

### Production-style local run

```bash
npm run build          # builds client/dist
npm start              # Express serves the API + built SPA on :4000
```

---

## Demo accounts

All seeded accounts use the same password: **`Admin@12345`**, **`Agent@12345`**
or **`Applicant@12345`** as listed.

| Role      | Email                    | Password         |
| --------- | ------------------------ | ---------------- |
| Admin     | `admin@visaflow.dev`     | `Admin@12345`    |
| Agent     | `agent@visaflow.dev`     | `Agent@12345`    |
| Applicant | `applicant@visaflow.dev` | `Applicant@12345` |
| Applicant | `priya@visaflow.dev`     | `Applicant@12345` |

Seeded applications cover each state:

| Reference         | Status                     |
| ----------------- | -------------------------- |
| `VSA-2026-DEMO01` | `under_review`             |
| `VSA-2026-DEMO02` | `approved`                 |
| `VSA-2026-DEMO03` | `draft`                    |
| `VSA-2026-DEMO04` | `submitted`                |
| `VSA-2026-DEMO05` | `additional_info_required` |
| `VSA-2026-DEMO06` | `draft` (India — UPI demo) |

The seed also includes 112 countries and 11 visa policies across the US, UK,
Canada, Germany, Portugal, Japan, UAE, Australia, India and Thailand.

---

## How the policy engine works

Each row in `visa_policies` stores two JSONB documents:

```jsonc
// requirements_json
{
  "schemaVersion": 1,
  "sections": [
    {
      "key": "personal",
      "title": "Personal details",
      "fields": [
        { "key": "fullName", "label": "Full name", "type": "text", "required": true, "prefill": "fullName" },
        { "key": "purpose", "label": "Purpose", "type": "select", "required": true,
          "options": [{ "value": "tourism", "label": "Tourism" }] },
        { "key": "companyName", "label": "Host company", "type": "text",
          "showIf": { "field": "purpose", "equals": "business" } }
      ]
    }
  ],
  "documents": [
    { "key": "passport_scan", "label": "Passport bio page", "required": true,
      "accept": ["application/pdf", "image/jpeg", "image/png"], "maxSizeMB": 5 }
  ],
  "notes": ["Bring your original passport to the interview."]
}

// eligibility_rules
{
  "default": "eligible",          // eligible | eta | not_eligible
  "excluded": ["KP", "IR", "SY"],
  "eta": [],
  "notes": "Indicative only — the consulate decides."
}
```

The same contract drives both sides:

1. **Authoring** — admins submit the JSON through `/api/admin/policies`; Zod
   validates field keys, option lists, regex patterns, dates, ranges, document
   slots and `showIf` references before anything is saved.
2. **Rendering** — `client/src/components/DynamicFormRenderer.jsx` walks the
   sections, renders the right control per `type`, applies `showIf`, and
   prefills profile values.
3. **Validation** — `server/src/services/policyEngine.js` builds a Zod schema
   from the policy at request time. Draft saves are partial; required fields,
   conditional requirements, ages, date bounds, patterns, country codes and
   option values are enforced on submit/resubmit.
4. **Documents** — each slot defines accepted MIME types and a max size. The
   upload endpoint checks the slot, MIME type and size before writing a
   randomly named file outside the web root.
5. **Eligibility** — computed from `eligibility_rules` and the applicant's
   nationality; it is informational and never blocks an application.

Adding a new destination or visa route is data entry, not a code change.

---

## Application lifecycle

```text
draft ──submit──▶ submitted ──▶ under_review ──▶ approved
  │                   │              │
  │                   │              ├──▶ rejected
  │                   │              └──▶ additional_info_required
  │                   └──▶ rejected            │
  │                                            ├──resubmit──▶ under_review
  └──cancel──▶ cancelled                       └──▶ rejected
```

- `submitted → under_review`, `submitted → rejected`,
  `submitted → additional_info_required`
- `under_review → approved`, `under_review → rejected`,
  `under_review → additional_info_required`
- `additional_info_required → under_review` (resubmit), or `→ rejected`
- `draft` and `additional_info_required` applications are editable; drafts may
  be saved incomplete.
- Payment is handled by a sandbox gateway: `POST /api/applications/:id/pay`
  validates the chosen method, writes a `payments` audit row, and only marks the
  application `paid` when the gateway returns success. Submitting requires
  payment.
- Every transition writes an `application_status_history` row (actor, from/to
  status, note), which powers the timeline and is the idempotency key for
  status-change emails.

---

## Payment gateway

Payments run through a provider-agnostic **sandbox gateway**
(`server/src/modules/payments/paymentGateway.js`). It validates the instrument,
returns a gateway reference and records every attempt in `payments`; only a
successful attempt sets `applications.payment_status = 'paid'`. No real money
moves, and no provider credentials are required.

### Methods

| Method        | Payload fields                                                        | Notes                                                                 |
| ------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `credit_card` | `cardholderName`, `cardNumber`, `expiry` (`MM/YY`), `cvv`              | Luhn check, expiry check, brand detection, masked storage              |
| `debit_card`  | Same as credit card                                                   | Recorded separately from credit cards                                  |
| `net_banking` | `bankCode`                                                            | Bank must exist in the destination country's catalogue                 |
| `upi`         | `upiId`                                                               | Enabled **only** when the destination is India (`IN`), UAE (`AE`) or Vietnam (`VN`) |

Net-banking catalogues live in
`server/src/modules/payments/paymentBanks.js`. They cover India, the UAE,
Vietnam, the US, UK, Canada, Germany, Portugal, Japan, Australia and Thailand,
with a participating-international-bank fallback for other destinations.

### Sandbox test values

| Card number           | Result             |
| --------------------- | ------------------ |
| `4242 4242 4242 4242` | Success (Visa)     |
| `5555 5555 5555 4444` | Success (Mastercard) |
| `3782 822463 10005`   | Success (Amex)     |
| `4000 0000 0000 0002` | Declined           |
| `4000 0000 0000 9995` | Insufficient funds |
| `4000 0000 0000 0069` | Expired card       |

Use any future expiry and any 3–4 digit CVV. Net banking always succeeds in the
sandbox. UPI succeeds with `success@upi` and fails with `fail@upi` (or any ID
starting with `fail`).

The India draft `VSA-2026-DEMO06` (Priya) is seeded specifically so the UPI
checkout can be tried immediately.

### Data minimisation

`payments` stores the method, status, amount, gateway reference, bank name,
card brand/last four, cardholder name and a masked UPI ID. Full card numbers,
CVVs and full UPI IDs are never persisted. The checkout page also warns that a
live integration must tokenise card data with the provider rather than sending
raw PANs through the application server.

---

## Email notifications

Every visa status change creates one transactional email per recipient. The
notification layer is provider-agnostic: `EMAIL_TRANSPORT=log` (the default)
prints a structured `[email:log]` line and records delivery, while
`EMAIL_TRANSPORT=smtp` sends through any SMTP relay using nodemailer.

### When emails are sent

| Trigger | From → To |
| ------- | --------- |
| Applicant submits a draft | `draft → submitted` |
| Applicant resubmits after information request | `additional_info_required → submitted` |
| Applicant cancels | any cancellable status → `cancelled` |
| Staff transition | `submitted`/`under_review`/`additional_info_required` → next status |

### Recipients

| Audience   | Who receives it |
| ---------- | --------------- |
| `customer` | The applicant who owns the application |
| `admin`    | Every active administrator |
| `internal` | The assigned officer, every active agent (internal sub-user) and any extra addresses in `NOTIFICATION_INTERNAL_EMAILS` |
| `routing`  | `EMAIL_ROUTING_ADDRESS` — defaults to `visa@bookingnavigation.com` |

Recipients are deduplicated case-insensitively; the most specific audience wins
(`customer` > `admin` > `internal` > `routing`), so nobody gets two copies.
The routing address always receives a copy, and replies default to it via
`EMAIL_REPLY_TO`.

### Delivery audit and resend

Each attempt is stored in `email_notifications` with the recipient, audience,
subject, status (`queued`, `sent`, `failed`, `skipped`), provider, provider
message id, error and timestamps. A partial unique index on
`(history_id, recipient_email)` makes dispatch idempotent, so retried requests
cannot email the same person twice for the same status event.

Admins see the per-application delivery history on the admin application detail
page and can resend any notification that is not already `sent`. Notification
failures never break a status transition: `notifyStatusChange` catches and logs
errors after the database transaction commits.

### Configuration

| Variable | Default | Purpose |
| -------- | ------- | ------- |
| `APP_BASE_URL` | `http://localhost:5173` | Base URL for links inside emails |
| `EMAIL_ENABLED` | `true` | Set `false` to record notifications as `skipped` without sending |
| `EMAIL_TRANSPORT` | `log` | `log` or `smtp` |
| `EMAIL_FROM` | `VisaFlow <visa@bookingnavigation.com>` | Sender header |
| `EMAIL_ROUTING_ADDRESS` | `visa@bookingnavigation.com` | Central mailbox that always receives a copy |
| `EMAIL_REPLY_TO` | routing address | Optional Reply-To header |
| `NOTIFICATION_INTERNAL_EMAILS` | empty | Comma-separated extra internal recipients |
| `SMTP_HOST` | — | Required when `EMAIL_TRANSPORT=smtp` |
| `SMTP_PORT` | `587` | SMTP port |
| `SMTP_SECURE` | `false` | `true` for implicit TLS (usually port 465) |
| `SMTP_USER` / `SMTP_PASS` | — | Optional SMTP credentials |

Production boots refuse `EMAIL_TRANSPORT=smtp` without `SMTP_HOST`, and warn
when the `log` transport is active.

---

## API overview

Base URL: `/api`. Errors use
`{ "error": { "code", "message", "requestId", "details?" } }`.

### Public

| Method | Path                | Description                                   |
| ------ | ------------------- | --------------------------------------------- |
| GET    | `/health`           | Liveness + database probe                     |
| GET    | `/countries`        | Active countries (`search`, `region`, …)      |
| GET    | `/policies`         | Visa finder (`destination`, `nationality`, …) |
| GET    | `/policies/types`   | Visa type facets                              |
| GET    | `/policies/:id`     | Full policy + requirements + eligibility      |
| GET    | `/policies/:id/flyer` | Policy flyer image (public, cached)         |
| GET    | `/content`          | Published portal content (`locale`, `country`, `type`) |
| GET    | `/content/:slug`    | Resolved published page (country/locale fallback) |

### Auth

| Method | Path             | Description                                      |
| ------ | ---------------- | ------------------------------------------------ |
| POST   | `/auth/register` | Create an applicant account                     |
| POST   | `/auth/login`    | Access token + httpOnly refresh cookie          |
| POST   | `/auth/refresh`  | Rotate refresh token, issue a new access token  |
| POST   | `/auth/logout`   | Revoke refresh token and clear the cookie       |
| GET    | `/auth/me`       | Current profile                                 |
| PATCH  | `/auth/me`       | Update name, phone, nationality                 |

### Applicant (Bearer token)

| Method | Path                                | Description                          |
| ------ | ----------------------------------- | ------------------------------------ |
| GET    | `/applications`                     | Own applications (`status`, paging)  |
| POST   | `/applications`                     | Start a draft (`policyId`)           |
| GET    | `/applications/:id`                 | Detail, requirements, docs, history  |
| PATCH  | `/applications/:id`                 | Save draft answers (partial allowed) |
| DELETE | `/applications/:id`                 | Delete a draft                       |
| POST   | `/applications/:id/documents`       | Multipart upload (`slotKey`, `file`) |
| DELETE | `/applications/:id/documents/:docId`| Remove a document                    |
| GET    | `/applications/:id/payment-options` | Methods, country banks, UPI eligibility |
| GET    | `/applications/:id/payments`        | Payment attempt history              |
| POST   | `/applications/:id/pay`             | Card, net-banking or UPI payment     |
| POST   | `/applications/:id/submit`          | Validate + submit                    |
| POST   | `/applications/:id/resubmit`        | Resubmit after additional info       |
| POST   | `/applications/:id/cancel`          | Cancel                               |
| GET    | `/documents/:id/download`           | Authenticated, ownership-checked     |

### Staff (`agent` or `admin`)

| Method | Path                                | Description                          |
| ------ | ----------------------------------- | ------------------------------------ |
| GET    | `/admin/stats`                      | Dashboard counters                   |
| GET    | `/admin/applications`               | Review queue with filters            |
| GET    | `/admin/applications/:id`           | Full application                     |
| PATCH  | `/admin/applications/:id/status`    | Status transition + note             |
| PATCH  | `/admin/documents/:id/verify`       | Verify or reject a document          |
| GET    | `/admin/email-notifications`        | Email delivery history (`applicationId`, `status`, `search`, paging) |
| GET    | `/admin/workflow`                   | Workflow stages and transitions      |
| GET    | `/admin/workflow/next/:status`      | Allowed staff next statuses          |
| GET    | `/admin/content`                    | Content list with filters and paging |
| GET    | `/admin/content/stats`              | Content counts by status/locale      |
| GET    | `/admin/content/:id`                | Content entry with version history   |
| POST   | `/admin/content`                    | Create a draft (`content.edit`)      |
| PATCH  | `/admin/content/:id`                | Update a draft; resets status        |
| POST   | `/admin/content/:id/actions`        | Submit, approve, publish, schedule, archive… |
| POST   | `/admin/content/:id/rollback`       | Restore a version as a new draft     |

### Admin only

| Method | Path                            | Description                       |
| ------ | ------------------------------- | --------------------------------- |
| PATCH  | `/admin/applications/:id/assign` | Assign an agent                  |
| GET    | `/admin/users`                  | Staff directory                   |
| GET    | `/admin/policies`               | All policies, including inactive  |
| POST   | `/admin/policies`               | Create policy                     |
| GET    | `/admin/policies/:id`           | Full authoring payload            |
| PATCH  | `/admin/policies/:id`           | Update policy                     |
| POST   | `/admin/policies/:id/flyer`     | Upload / replace policy flyer     |
| DELETE | `/admin/policies/:id/flyer`     | Remove policy flyer               |
| GET    | `/admin/countries`              | All countries                     |
| POST   | `/admin/countries`              | Create country                    |
| PATCH  | `/admin/countries/:code`        | Update / activate / deactivate    |
| GET    | `/admin/email-notifications/settings` | Active transport and routing settings |
| POST   | `/admin/email-notifications/:id/resend` | Resend one notification     |
| GET    | `/admin/settings`               | System settings                  |
| PATCH  | `/admin/settings/:key`          | Update a settings group          |
| GET    | `/admin/reports`                | Analytics for a date range       |
| GET    | `/admin/accounts`               | Users & permissions              |
| GET    | `/admin/accounts/permissions`   | Permission catalog               |
| POST   | `/admin/accounts`               | Create a staff/account user      |
| PATCH  | `/admin/accounts/:id`           | Role, status, permissions, password |
| PATCH  | `/admin/workflow/stages/:status`| Update a stage                   |
| POST   | `/admin/workflow/transitions`   | Add or update a transition       |
| DELETE | `/admin/workflow/transitions/:fromStatus/:toStatus` | Remove a transition |

Catalogue authoring (visa policies, countries, requirements and fees) remains
admin-only. Other staff routes enforce granular permissions
(`content.edit`, `content.approve`, `content.publish`, `content.translate`,
`requirements.manage`, `fees.manage`, `workflow.manage`, `settings.manage`,
`users.manage`, `notifications.manage`, `reports.view`); administrators pass
every check.

Rate limits apply to auth and upload routes.

---

## Database overview

The authoritative DDL is [`server/src/db/schema.sql`](server/src/db/schema.sql).

| Table                 | Purpose                                                        |
| --------------------- | -------------------------------------------------------------- |
| `users`               | Applicants, agents, admins; bcrypt hashes, profile, granular permissions JSONB |
| `countries`           | ISO-3166 alpha-2 catalogue, region, active flag                |
| `visa_policies`       | Requirements JSONB, eligibility JSONB, fees, processing, version, flyer metadata |
| `applications`        | Owner, policy, status, answers JSONB, payment, assignment      |
| `payments`            | Gateway attempts, method, masked instrument, status, reference |
| `documents`           | Slot key, metadata, stored path, verification state            |
| `application_status_history` | Immutable audit trail of status transitions             |
| `email_notifications` | Status-change email outbox: recipient, audience, status, error |
| `refresh_tokens`      | Hashed refresh tokens, expiry, rotation/reuse tracking         |
| `app_settings`        | General, content, notification, security and fee settings      |
| `workflow_stages`     | Workflow labels, ordering, terminal/active flags               |
| `workflow_transitions`| Allowed status moves, including staff-allowed flag             |
| `content_entries`     | CMS entries scoped by slug, locale and country                 |
| `content_versions`    | Immutable content snapshots for history and rollback           |

Enums: `user_role`, `application_status`, `payment_status`, `payment_method`,
`payment_record_status`, `document_status`, `entry_type`.

Key integrity rules: unique `(country_id, visa_type)` policies, unique
application references, unique `(application_id, slot_key)` documents,
`ON DELETE` rules that keep audit rows meaningful, and triggers that maintain
`updated_at` timestamps.

---

## Security notes

- **SQL injection** — every query uses parameterised `$n` placeholders; dynamic
  filters only concatenate fixed column expressions, never user input.
- **RBAC** — `authenticate` reloads the user from the database on each request,
  so role changes and deactivations apply immediately. `staffOnly` and
  `adminOnly` gate review and authoring routes.
- **Passwords** — bcrypt with a cost factor; password policy is enforced by Zod.
- **Tokens** — short-lived access JWT in memory on the client; refresh token is
  httpOnly, rotated on every refresh, and stored only as a hash server-side.
  Reuse of a rotated token revokes the session family.
- **Validation** — Zod validates params, query strings and bodies. Policy JSON is
  re-validated on write and again when building the submission schema.
- **Uploads** — slot allow-lists, MIME checks, per-slot size limits, random
  storage names, `resolveStoragePath` containment, and an authenticated download
  endpoint that checks ownership/staff access. Policy flyers are image-only,
  capped by `MAX_FLYER_MB`, and served through a public read endpoint.
- **Hardening** — Helmet security headers, CORS allow-list, request size limits,
  rate limiting, centralised error handling that does not leak stack traces in
  production, and `Cache-Control: private, no-store` on document downloads.
- **Ownership** — applicants can only read/modify their own applications and
  documents; staff access is checked separately.
- **Payments** — method-specific Zod validation, Luhn/expiry checks, destination
  bank allow-listing, server-side UPI country gating, and audit rows for failed
  attempts. Only masked card/UPI data is stored; full PANs and CVVs are discarded
  after validation.
- **Email** — templates HTML-escape every interpolated value, SMTP credentials
  stay in environment variables, and the delivery log never stores secrets. The
  routing mailbox receives a copy of every status email for operational review.

---

## Scripts

From the repo root:

| Script               | Description                                          |
| -------------------- | ---------------------------------------------------- |
| `npm run dev`        | API + Vite dev servers together                      |
| `npm run dev:server` | API only (`node --watch`)                            |
| `npm run dev:client` | Vite only                                            |
| `npm run build`      | Build the client to `client/dist`                    |
| `npm start`          | Serve API + built client on port 4000                |
| `npm run db:embedded`| Start the embedded PostgreSQL cluster                |
| `npm run db:migrate` | Apply `schema.sql`                                   |
| `npm run db:seed`    | Insert demo users, countries, policies, applications |
| `npm run db:reset`   | Recreate schema + reseed                             |
| `npm test`           | Server test runner (`node --test`; no test files yet) |

---

## Production caveats

This repository is a demonstration, not a compliance-ready visa system.

- **Payments use a sandbox gateway.** No real money moves and the paid flag is
  not proof of funds. To go live, replace `paymentGateway.js` with a PSP adapter
  (Stripe/Adyen/Razorpay), tokenise card data in the provider's hosted fields or
  SDK, and mark applications paid only from a verified, idempotent webhook.
  Add refunds, reconciliation, chargeback handling, 3-D Secure/SCA, PCI-DSS
  scope review and provider-side fraud rules.
- **Local document storage.** Files live in `server/uploads/` on the API host.
  Production needs object storage with encryption at rest, lifecycle rules,
  retention/deletion policy, malware scanning and audit logging.
- **Email delivery needs a real provider.** The default `log` transport records
  notifications without sending them. Set `EMAIL_TRANSPORT=smtp` and real
  `SMTP_*` credentials (or swap in an API-based provider) before relying on
  status emails. Add bounce/complaint handling, SPF/DKIM/DMARC, unsubscribe
  rules where applicable, retry/backoff for transient failures and alerting on
  a growing `failed` queue. There is still no email verification or
  password-reset flow.
- **Embedded PostgreSQL is for development only.** Point `DATABASE_URL` at a
  managed PostgreSQL instance with backups, TLS, least-privilege roles and
  connection pooling.
- **`schema.sql` is not a migration framework.** Use a real migration tool
  (node-pg-migrate, Prisma Migrate, Flyway, …) and review changes for zero
  downtime before production.
- **Secrets and cookies.** Replace `JWT_ACCESS_SECRET`, serve over HTTPS, set
  `COOKIE_SECURE=true`, use `SameSite=None; Secure` only when the API and web
  app are on different sites, and rotate secrets.
- **Rate limiting is in-process.** Use a shared store (Redis) behind multiple
  instances and add per-account lockouts.
- **No virus scanning or content disarm.** Validate file signatures, scan uploads
  and serve them from a separate origin with `Content-Disposition: attachment`.
- **Compliance is out of scope.** Real visa systems need GDPR/data-residency
  controls, consent, retention schedules, accessibility conformance, audit
  trails, PII minimisation, background checks and human review guarantees.
- **Policy correctness is operational.** Seeded fees, processing times and
  eligibility are illustrative. Governments change rules; treat policy content
  as data that needs an owner, review and versioning.
- **No automated browser/E2E suite.** The API is exercised by manual smoke tests
  during development; add unit/integration/E2E coverage before relying on it.
- **No observability stack.** Add structured logs, metrics, tracing and alerts;
  the current logger writes request lines to stdout.

---

## Troubleshooting

**Port 5432 is already in use**

Stop the other PostgreSQL instance, or start the embedded cluster on another port
and update `DATABASE_URL`:

```powershell
$env:PG_PORT=5433; npm run db:embedded
# then set DATABASE_URL=postgresql://visaflow:visaflow_dev@localhost:5433/visaflow
```

**`ECONNREFUSED` / database connection errors**

Make sure `npm run db:embedded` (or Docker) is still running, then re-run
`npm run db:migrate`.

**`relation "..." does not exist`**

The schema was not applied to the current database. Run `npm run db:migrate`.

**Stale or inconsistent demo data**

```bash
npm run db:reset
```

**Uploads fail with “must be smaller than …”**

Limits come from each policy document slot (`maxSizeMB`) and
`MAX_UPLOAD_MB`. Adjust the policy JSON or the env var.

**Flyer upload is rejected**

Flyers must be JPEG, PNG or WebP and no larger than `MAX_FLYER_MB` (default
5 MB). New policies must be saved before a flyer can be attached.

**Windows: `npm` is not recognised**

Use `npm.cmd` in PowerShell, or run the commands from a shell where the Node
installer’s PATH is active.

---

Built as a portfolio/demo project. The policy engine, schema and API are
structured so that a production implementation can replace the sandbox pieces
without rewriting the application model.
