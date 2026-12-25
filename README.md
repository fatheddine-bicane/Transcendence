_This project has been created as part of the 42 curriculum by ahamadi, mlabrirh, mgamraou, fbicane, klaayoun._

# NafsCare (Transcendence)

## Description

**NafsCare** (working name: **Nafs**) is a telehealth web platform designed to connect patients in Morocco with verified mental health counselors. It provides structured patient–counselor matching, real-time appointment chat, online session scheduling with Google Meet integration, counselor credential verification, and an internal staff administration portal.

### Key Features

- **Patient & Counselor Portal (`web`):** Multilingual (`en`, `fr`, `es`, `ar` with full RTL support), responsive Next.js application with SSR, patient preference matching, counselor discovery with filters/sorting/pagination, slot booking, live WebSocket chat, and file upload with progress & preview.
- **Staff & Admin Portal (`internal`):** Role-based internal dashboard for reviewing counselor onboarding applications/documents, managing staff accounts (invite, update, delete), and configuring custom RBAC roles and permissions.
- **Real-Time & Async Services (`backend`):** NestJS REST API & Socket.IO `/chat` gateway, Argon2 password hashing, JWT + HttpOnly refresh token rotation, S3-compatible presigned document storage, transactional email notifications, and scheduled cron jobs for appointment lifecycle management.
- **Cloud-Native Infrastructure:** Single-command local HTTPS Docker Compose stack (`make` + Caddy) as well as full Kubernetes (`k3d` / DigitalOcean DOKS) and Terraform IaC deployments.

---

## Instructions

### Prerequisites

- **Docker Engine** & **Docker Compose** plugin
- **Make** (optional, wraps `docker compose` and `composer`)
- **Node.js 26+** & **Go 1.24+** (only needed for local non-container development or building `bin/composer`)

### 1. Local Docker Compose with HTTPS (Recommended)

```bash
cp .env.example .env   # optional — `make` copies this automatically if .env is missing
make
```

`make` builds and starts `db`, `redis`, `mailpit`, `s3`, `migrate`, `backend`, `web`, `internal`, and Caddy `proxy` (`docker compose up --build`).

- **Patient & counselor portal (`web`):** `https://app.localhost`
- **Staff & admin portal (`internal`):** `https://internal.localhost`
- **Backend API & Socket.IO (`backend`):** `https://api.localhost`
- **S3 object storage (`s3`):** `https://s3.localhost`
- **Mailpit inbox:** `http://localhost:8025`

Accept Caddy's local self-signed certificate on first visit to `https://app.localhost`, `https://api.localhost`, and `https://s3.localhost`.

Optional database seeding:

```bash
docker compose run --rm migrate npx prisma db seed --config prisma7.config.ts
docker compose run --rm -e ADMIN_EMAIL=admin@nafscare.casa -e ADMIN_PASSWORD='Password123!' migrate npx tsx prisma/seed-admin.ts
```

Optional Prisma Studio (connects to `db` on `127.0.0.1:5432`):

```bash
cd backend
npx prisma studio --config prisma7.config.ts --url "postgresql://nafs:nafs_local_password@127.0.0.1:5432/nafs"
```

Stop or reset:

```bash
make compose-down       # stop containers
make compose-down-wipe  # stop containers and remove volumes
```

### 2. Local Kubernetes (`k3d`)

See [docs/devops/local-k8s.md](docs/devops/local-k8s.md) for `make apps-up`, the `composer` CLI, and `/etc/hosts` entries for `*.localhost`.

---

## Team Information

| Login      | Assigned Role(s)                                    | Responsibilities                                                                                                                                                                                                                                 |
| ---------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ahamadi`  | **Product Owner (PO)** & Developer                  | Defines product vision, prioritizes the backlog, validates completed features, and contributes to Frameworks/ORM, Authentication/Profiles/RBAC, CRUD Notification System, and Cross-Browser Compatibility.                                         |
| `fbicane`  | **Technical Lead / Architect** & Developer          | Defines system architecture, oversees code quality and reviews, and contributes to Frameworks/ORM, Authentication/RBAC, Counselor Onboarding & File Upload/Management, and Matching/Advanced Search/Booking.                                         |
| `mlabrirh` | **Project Manager (PM) / Scrum Master** & Developer | Coordinates sprint planning, tracks progress and blockers, and contributes to Frameworks/ORM, Authentication/RBAC, Counselor Onboarding & File Upload/Management, and CRUD Notification System.                                                  |
| `mgamraou` | **Developer**                                       | Implements Real-Time WebSocket Chat (Socket.IO), Redis-backed live presence, Google Meet & session cron, User Interactions, Matching/Advanced Search/Booking, and contributes to Frameworks/ORM & Authentication/RBAC.                             |
| `klaayoun` | **Developer**                                       | Leads SSR, `@repo/ui` Design System, i18n (`en`/`fr`/`es`/`ar`) & RTL, Cross-Browser Compatibility, Legal Pages, and DevOps/Infra (Kubernetes, Terraform, Docker Compose HTTPS, `composer`, CI/CD); contributes to RBAC, Search, Files, and Toasts. |

---

## Project Management

- **Work Organization:** Features and modules were broken down into scoped issues and feature branches (`feat/*`, `fix/*`) targeting `develop`, with pull requests reviewed by at least one teammate before merging.
- **Tools:** GitHub Issues and Pull Requests for task tracking, CI checks (`build-staging.yaml`), and automated staging deployments (`deploy-staging.yaml`).
- **Communication:** Discord and regular sync meetings to align on API contracts, database schema changes, and sprint priorities.

---

## Technical Stack

- **Frontend:** **Next.js 16** (App Router, SSR, standalone output), **React 19**, **TypeScript**, **Tailwind CSS v4**, **tRPC v11**, **TanStack Query & Form**, **Zod**, **`next-intl`** (`en`, `fr`, `es`, `ar` with RTL), and a shared **`@repo/ui`** component library.
  - _Justification:_ Next.js App Router provides SSR, server-side tRPC prefetching, and clean separation between the public portal (`web`) and staff portal (`internal`) inside a Turborepo monorepo.
- **Backend:** **NestJS 12**, **TypeScript**, **Prisma 7** (`@prisma/adapter-pg`), **Socket.IO**, **Argon2**, **JWT** (short-lived access token + HttpOnly refresh cookie rotation), **Nodemailer**, **`nestjs-pino`**, **Vitest**.
  - _Justification:_ NestJS enforces modular architecture (guards, pipes, DTO validation, scheduled tasks, WebSocket gateways) that scales cleanly across a 5-person team.
- **Database:** **PostgreSQL 18** (with **Redis 7.4** for role/permission caching).
  - _Justification:_ NafsCare's domain is strongly relational (users, roles/permissions, counselor profiles, availability slots, 1-to-1 appointments, documents, and messages) and requires ACID transactions and row-level locking (`SELECT ... FOR UPDATE`) to prevent double-booking and approval race conditions.
- **Storage, Proxy & Infra:** **SeaweedFS** (local S3) / **DigitalOcean Spaces**, **Caddy** (local HTTPS reverse proxy), **Docker Compose**, **Kubernetes** (`k3d` / DigitalOcean DOKS), **Terraform**, **GitHub Actions**.

---

## Database Schema

Defined in [`backend/prisma/schema.prisma`](backend/prisma/schema.prisma).

```mermaid
erDiagram
    users ||--o| profiles : has
    users ||--o| patients : "is (patient)"
    users ||--o| counselors : "is (counselor)"
    users ||--o| internals : "is (staff)"
    users ||--o{ refresh_tokens : owns
    users ||--o{ user_roles : assigned
    roles ||--o{ user_roles : maps
    roles ||--o{ role_permissions : grants
    permissions ||--o{ role_permissions : maps

    profiles ||--o{ profile_languages : speaks
    languages ||--o{ profile_languages : maps
    counselors ||--o{ counselor_specialties : offers
    specialties ||--o{ counselor_specialties : maps
    patients ||--o| patient_preferences : sets

    counselors ||--o{ slots : publishes
    slots ||--o{ appointments : books
    patients ||--o{ appointments : attends
    counselors ||--o{ appointments : conducts
    appointments ||--o{ message : contains
    users ||--o{ message : sends
    users ||--o{ documents : uploads
```

### Key Tables & Relations

- **`users` & auth:** `users` (`id`, `email`, `hashed_password`, `first_name`, `last_name`, `phone`, `city`, `must_change_password`), `refresh_tokens` (`token_hash`, `family_id`, `expires_at`, `revoked_at`).
- **`roles`, `permissions`, `role_permissions`, `user_roles`:** Dynamic RBAC mapping internal staff to granular permissions (`users:*`, `roles:*`, `counselors:*`, `documents:*`).
- **`profiles`, `patients`, `counselors`, `internals`:** 1-to-1 user subtype tables; `counselors` tracks `review_status` (`DRAFT`, `PENDING`, `APPROVED`, `RESUBMIT`, `REJECTED`), `license_number`, `professional_title`, `price`, and `exp_years`.
- **`slots` & `appointments`:** Counselor availability windows (`start_time`, `end_time`, `slot_state`) and booked sessions (`state`: `PENDING`, `LIVE`, `COMPLETED`, `NO_SHOW`, `CANCELED`, `EXPIRED`; `meet_link`).
- **`documents` & `message`:** S3 object metadata (`document_type`, `status`, `s3_key`) and persisted appointment chat messages.

---

## Features List

| Feature                                            | Owner(s)                                                 | Description                                                                                                                                                      |
| -------------------------------------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Authentication, Profiles & Staff RBAC              | `ahamadi`, `mlabrirh`, `mgamraou`, `fbicane`, `klaayoun` | Signup/signin, Argon2 hashing, JWT + rotating HttpOnly refresh cookies, single-flight silent refresh, profile management, and internal RBAC (users/roles/perms). |
| Counselor Onboarding, Review & S3 Documents        | `mlabrirh`, `fbicane`, `klaayoun`                        | Multi-section counselor application, presigned S3 upload/download with progress bar & preview, and internal review workflow (`APPROVED`/`RESUBMIT`/`REJECTED`).  |
| Matching, Search, Slots & Booking                  | `mgamraou`, `fbicane`, `klaayoun`                        | Patient preference matching, counselor search with filters/sorting/pagination, and atomic slot booking.                                                          |
| Real-Time Chat, Google Meet & Session Cron         | `mgamraou`                                               | Socket.IO `/chat` room messaging with history persistence, Redis-backed live participant online/offline presence, Google Meet link generation, and scheduled appointment lifecycle finalization. |
| Frontend Architecture, Design System, i18n & Legal | `klaayoun`                                               | Next.js SSR + tRPC setup, `@repo/ui` design system, `en`/`fr`/`es`/`ar` translations, Arabic RTL layout mirroring, Privacy Policy, and Terms of Service.         |
| DevOps, K8s, Terraform & CI/CD                     | `klaayoun`                                               | Docker Compose HTTPS stack (`make` + Caddy), `k3d` / DOKS Kustomize overlays, Go `composer` CLI, Terraform IaC, and GitHub Actions CI/CD.                        |

---

## Modules

Point values follow the subject: **Major = 2 pts**, **Minor = 1 pt** (minimum 14 pts required; up to 5 bonus pts).

| Category             | Module                                         | Type  | Pts | Owner(s)                                                 | Implementation                                                                    |
| -------------------- | ---------------------------------------------- | ----- | --: | -------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Web                  | Use a framework for both frontend and backend  | Major |   2 | `ahamadi`, `mlabrirh`, `mgamraou`, `fbicane`, `klaayoun` | Next.js 16 + React 19 (`web`, `internal`) & NestJS 12 (`backend`)                 |
| Web                  | Real-time features using WebSockets            | Major |   2 | `mgamraou`                                               | Socket.IO `/chat` gateway (`chat.gateway.ts`) + Redis presence + `useAppointmentChatSocket` |
| Web                  | Allow users to interact with other users       | Major |   2 | `mgamraou`, `klaayoun`                                   | Appointment chat system, user/counselor profiles, and live online/offline presence            |
| User Management      | Advanced permissions system                    | Major |   2 | `ahamadi`, `mlabrirh`, `mgamraou`, `fbicane`, `klaayoun` | User CRUD, Roles & Permissions RBAC, role-gated `internal` portal                 |
| Modules of choice    | Kubernetes orchestration                       | Major |   2 | `klaayoun`                                               | Custom module — justification below                                               |
| Web                  | Use an ORM for the database                    | Minor |   1 | `ahamadi`, `mlabrirh`, `mgamraou`, `fbicane`, `klaayoun` | Prisma 7 (`@prisma/client` + `@prisma/adapter-pg`)                                |
| Web                  | Server-Side Rendering (SSR)                    | Minor |   1 | `klaayoun`                                               | Next.js App Router Server Components & server tRPC prefetch                       |
| Web                  | Custom-made design system                      | Minor |   1 | `klaayoun`                                               | `@repo/ui` (`theme.css`, `lucide-react`, 20+ reusable components)                 |
| Web                  | Advanced search (filters, sorting, pagination) | Minor |   1 | `mgamraou`, `fbicane`, `klaayoun`                        | Counselor, user, and role filtering, sorting, and pagination                      |
| Web                  | File upload and management system              | Minor |   1 | `mlabrirh`, `fbicane`, `klaayoun`                        | Presigned S3 upload/download, MIME/size validation, progress bar, preview, delete |
| Web                  | Complete notification system (CRUD actions)    | Minor |   1 | `klaayoun`, `mlabrirh`, `ahamadi`                        | Toast notifications across all CRUD actions (`web`, `internal`) + email alerts    |
| Accessibility & i18n | Support for multiple languages (≥ 3)           | Minor |   1 | `klaayoun`                                               | `next-intl` with `en`, `fr`, `es`, `ar` translations + `LocaleSwitcher`           |
| Accessibility & i18n | Right-to-left (RTL) language support           | Minor |   1 | `klaayoun`                                               | Arabic (`ar`) RTL direction & layout/sidebar mirroring                            |
| Accessibility & i18n | Support for additional browsers                | Minor |   1 | `klaayoun`, `ahamadi`                                    | Verified across Google Chrome, Mozilla Firefox, and Microsoft Edge; see below     |
| Modules of choice    | Terraform Infrastructure as Code               | Minor |   1 | `klaayoun`                                               | Custom module — justification below                                               |

**Total: 20 points** (14 mandatory + 6 extra; subject caps bonus at 5 pts → **19 pts max**).

### Browser Compatibility

All application features (authentication, SSR/tRPC, WebSocket chat, S3 file upload/preview, i18n/RTL, and internal RBAC) were tested on **Google Chrome**, **Mozilla Firefox**, and **Microsoft Edge**. No browser-specific limitations were found (in local HTTPS environments using Caddy's self-signed certificate, accept the certificate prompt once per browser).

### Major — Kubernetes orchestration (Modules of choice)

How to run locally: [docs/devops/local-k8s.md](docs/devops/local-k8s.md).

**Why we chose it.**  
Containerization is mandatory; we go further and run the full stack on **Kubernetes** — both locally (**k3d** with Traefik, cert-manager, and Mailpit) and in the cloud (**DOKS** with `ingress-nginx` and Cloudflare Origin CA) — so the same declarative Kustomize stack we demo locally is what runs live in staging/production, instead of a Compose-only demo path.

**Technical challenges it addresses.**  
Multi-service orchestration (`web`, `internal`, `backend`, `redis` StatefulSet with PVC, `backend-migrate` Job), environment parity via Kustomize overlays (`local` / `staging` / `prod`), HTTPS termination at Ingress, image import into the local cluster, and a single-command operator CLI (`make apps-up` / `tools/composer`) plus GitHub Actions CD ([`.github/workflows/deploy-staging.yaml`](.github/workflows/deploy-staging.yaml)).

**How it adds value to the project.**  
Self-healing restarts, readiness/liveness probes, in-cluster service discovery, TLS for browser→API as required by the subject, isolation between public and internal portals, and a repeatable one-command local bring-up for evaluation and daily development.

**Why Major (2 pts).**  
Substantial engineering surface: shared base manifests + multi-environment Kustomize overlays, Ingress TLS automation (`cert-manager` locally, Cloudflare Origin CA in cloud), k3d cluster bootstrap, Prisma migration Job, local-only Postgres/Mailpit overlays, CI/CD rollout pipeline, and a custom Go `composer` CLI — far beyond a wrapper around `docker compose up`.

**How it was implemented.**  
Manifests under [`infra/k8s/`](infra/k8s/); local lifecycle via root [`Makefile`](Makefile) and [`tools/composer/`](tools/composer/) (`apps-up`, `tls-up`, `images`, `seed`, `status`, `down` / `down-wipe`); cloud staging deployment via [`.github/workflows/deploy-staging.yaml`](.github/workflows/deploy-staging.yaml).

### Minor — Terraform Infrastructure as Code (Modules of choice)

**Why we chose it.**  
To take the Kubernetes stack live without manual dashboard setup, we codified our cloud infrastructure, networking, managed database, object storage, DNS, Origin TLS, and cluster secrets in **Terraform** (`infra/terraform/`).

**Technical challenges it addresses.**  
Environment-parameterized provisioning (`staging` / `production`), VPC isolation and DOKS-only database firewalling for Managed PostgreSQL 18, single-`apply` LoadBalancer IP wiring from `ingress-nginx` into Cloudflare `A` records, automated 15-year Cloudflare Origin CA certificate issuance (`tls` + `cloudflare` providers) into `Secret/nafs-ingress-tls`, and remote state in DigitalOcean Spaces.

**How it adds value to the project.**  
Makes the cloud environment reproducible and tear-downable in one command, eliminates drift and manual DNS/secret configuration, and enforces TLS end-to-end (Cloudflare **Full (strict)** + `?uselibpqcompat=true&sslmode=require` for Managed Postgres).

**Why Minor (1 pt).**  
Focused, self-contained IaC layer that orchestrates 5 Terraform providers (`digitalocean`, `cloudflare`, `kubernetes`, `tls`, `random`) with remote state and bridges cloud resources directly into the Kubernetes cluster's runtime secrets and ingress.

**How it was implemented.**  
HCL modules under [`infra/terraform/`](infra/terraform/) (`providers.tf`, `vpc.tf`, `main.tf`, `database.tf`, `storage.tf`, `nginx.tf`, `dns_tls.tf`, `k8s_secrets.tf`, `variables.tf`, `outputs.tf`).

---

## Individual Contributions

- **`ahamadi`:** Contributed to authentication, session security, user profiles, and staff RBAC (users, roles, and permissions).
- **`mlabrirh`:** Contributed to authentication/RBAC, counselor onboarding and internal review workflows, and S3 document management (upload/preview/validation).
- **`mgamraou`:** Built the Socket.IO real-time appointment chat, Redis-backed live participant online/offline presence, Google Meet integration, and scheduled appointment lifecycle cron; also contributed to authentication/RBAC, patient–counselor matching, slots, and booking.
- **`fbicane`:** Contributed to authentication/RBAC, counselor onboarding/review and S3 document handling, and patient–counselor matching, search/filters, slots, and booking.
- **`klaayoun`:** Built the frontend architecture (Next.js SSR, tRPC, `@repo/ui` design system), multilingual (`en`/`fr`/`es`/`ar`) + RTL support, Privacy Policy & Terms of Service pages, and DevOps/Infrastructure (Docker Compose HTTPS, Kubernetes Kustomize overlays, Go `composer` CLI, Terraform IaC, and GitHub Actions CI/CD), while also contributing to auth/RBAC, counselor onboarding/S3 documents, and matching/booking.

### Challenges & Solutions

- **Refresh-token rotation races:** Concurrent RSC renders and client-side tRPC requests could race on `POST /auth/refresh` and revoke the active token family. Solved by introducing a single-flight browser refresh helper (`refreshSessionSingleFlight`) and a `401` retry wrapper in `@repo/api`.
- **Browser vs. cluster API URLs in containers:** Server-side SSR/tRPC calls use internal cluster DNS (`http://backend:3000`), whereas browser Socket.IO connections require the public HTTPS origin. Solved by separating `API_URL` (server-only) from `PUBLIC_API_URL` (browser Socket.IO).
- **Concurrent slot booking & approval checks:** Prevented double-booking and race conditions between counselor approval and profile updates using Prisma transactions and `SELECT ... FOR UPDATE` locks.

---

## Resources

- [NestJS Documentation](https://docs.nestjs.com/)
- [Next.js App Router Documentation](https://nextjs.org/docs)
- [Prisma Documentation](https://www.prisma.io/docs)
- [tRPC Documentation](https://trpc.io/docs)
- [Socket.IO Documentation](https://socket.io/docs/v4/)
- [`next-intl` Documentation](https://next-intl.dev/)
- [Kubernetes & Kustomize Documentation](https://kubernetes.io/docs/)
- [Terraform DigitalOcean & Cloudflare Providers](https://registry.terraform.io/)

### AI Usage

AI tools were used as a development assistant for boilerplate generation, translation drafting (`fr`/`es`/`ar`), debugging Docker/Kubernetes networking and TypeScript errors, and reviewing documentation and test cases. All generated code, infrastructure manifests, and translations were reviewed, tested, and verified by the team.
