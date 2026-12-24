# Transcendence

A service connecting patients with the right psychologist (working name: **Nafs**).

## Local Kubernetes

See [docs/devops/local-k8s.md](docs/devops/local-k8s.md) for `make apps-up`, the `composer` CLI, and `/etc/hosts` entries for `*.localhost`.

## Modules

Point values follow the subject: **Major = 2 pts**, **Minor = 1 pt** (minimum 14 pts required).

| Module | Type | Pts | Owner(s) | Notes |
| --- | --- | ---: | --- | --- |
| Kubernetes orchestration (Modules of choice) | Major | 2 | *TBD* | Custom module — justification below |
| Terraform Infrastructure as Code (Modules of choice) | Minor | 1 | *TBD* | Custom module — justification below |

*More chosen modules will be listed here as they are locked in (current subtotal from DevOps/Infra modules of choice: **3 pts**).*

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
