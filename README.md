# Transcendence

A telehealth platform connecting patients with verified mental health counselors (working name: **Nafs / NafsCare**).

## Quick Start (Local Docker Compose + HTTPS)

Full walkthrough: [docs/backend/local-docker-compose.md](docs/backend/local-docker-compose.md).

```bash
make
```

`make` copies [`.env.example`](.env.example) to `.env` if missing and runs `docker compose up --build` using [`docker-compose.yml`](docker-compose.yml) and [`infra/caddy/Caddyfile`](infra/caddy/Caddyfile).

- **Patient & counselor portal (`web`):** `https://app.localhost`
- **Staff & admin portal (`internal`):** `https://internal.localhost`
- **Backend API & Socket.IO (`backend`):** `https://api.localhost`
- **S3 object storage (`s3`):** `https://s3.localhost`
- **Mailpit inbox:** `http://localhost:8025`

Optional seeding:

```bash
docker compose run --rm migrate npx prisma db seed --config prisma7.config.ts
docker compose run --rm -e ADMIN_EMAIL=admin@nafscare.casa -e ADMIN_PASSWORD='Password123!' migrate npx tsx prisma/seed-admin.ts
```

## Local Kubernetes

See [docs/devops/local-k8s.md](docs/devops/local-k8s.md) for `make apps-up`, the `composer` CLI, and `/etc/hosts` entries for `*.localhost`.

## Tech Stack

- **Frontend:** Next.js 16 (App Router, SSR), React 19, TypeScript, Tailwind CSS, tRPC, TanStack Query, `next-intl` (`en`, `fr`, `es`, `ar` with RTL), shared `@repo/ui` design system.
- **Backend:** NestJS 12, TypeScript, Prisma 7, Socket.IO, Argon2, JWT + HttpOnly refresh cookies, Nodemailer.
- **Data & Infra:** PostgreSQL 18, Redis 7.4, SeaweedFS (S3-compatible) / DigitalOcean Spaces, Caddy (local HTTPS), Docker Compose, Kubernetes (`k3d` / DOKS), Terraform.

## Modules

Point values follow the subject: **Major = 2 pts**, **Minor = 1 pt** (minimum 14 pts required; up to 5 bonus pts).

| Category | Module | Type | Pts | Notes |
| --- | --- | --- | ---: | --- |
| Web | Use a framework for both frontend and backend | Major | 2 | Next.js 16 + React 19 (`web`, `internal`) & NestJS 12 (`backend`) |
| Web | Real-time features using WebSockets | Major | 2 | Socket.IO `/chat` gateway + `useAppointmentChatSocket` |
| User Management | Advanced permissions system | Major | 2 | User CRUD, Roles & Permissions RBAC, role-gated `internal` portal |
| Modules of choice | Kubernetes orchestration | Major | 2 | Custom module — justification below |
| Web | Use an ORM for the database | Minor | 1 | Prisma 7 (`@prisma/client` + `@prisma/adapter-pg`) |
| Web | Server-Side Rendering (SSR) | Minor | 1 | Next.js App Router Server Components & server tRPC prefetch |
| Web | Custom-made design system | Minor | 1 | `@repo/ui` (`theme.css`, `lucide-react`, 20+ reusable components) |
| Web | Advanced search (filters, sorting, pagination) | Minor | 1 | Counselor, user, and role filtering, sorting, and pagination |
| Web | File upload and management system | Minor | 1 | Presigned S3 upload/download, MIME/size validation, progress bar, preview, delete |
| Accessibility & i18n | Support for multiple languages (≥ 3) | Minor | 1 | `next-intl` with `en`, `fr`, `es`, `ar` translations + `LocaleSwitcher` |
| Accessibility & i18n | Right-to-left (RTL) language support | Minor | 1 | Arabic (`ar`) RTL direction & layout/sidebar mirroring |
| Modules of choice | Terraform Infrastructure as Code | Minor | 1 | Custom module — justification below |

**Total: 16 points** (14 mandatory + 2 bonus).

### Major — Kubernetes orchestration (Modules of choice)

Full write-up: [docs/modules/kubernetes.md](docs/modules/kubernetes.md). How to run locally: [docs/devops/local-k8s.md](docs/devops/local-k8s.md).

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

Full write-up: [docs/modules/terraform.md](docs/modules/terraform.md).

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
