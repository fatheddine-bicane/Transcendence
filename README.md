# Transcendence

A service connecting patients with the right psychologist (working name: **Nafs**).

## Local Kubernetes

See [docs/devops/local-k8s.md](docs/devops/local-k8s.md) for `make apps-up`, the `composer` CLI, and `/etc/hosts` entries for `*.localhost`.

## Modules

Point values follow the subject: **Major = 2 pts**, **Minor = 1 pt**.

| Module | Type | Pts | Notes |
| --- | --- | ---: | --- |
| Kubernetes orchestration (Modules of choice) | Major | 2 | Custom module — justification below |

*More chosen modules will be listed here as they are locked in.*

### Major — Kubernetes orchestration (Modules of choice)

Full write-up: [docs/modules/kubernetes.md](docs/modules/kubernetes.md). How to run: [docs/devops/local-k8s.md](docs/devops/local-k8s.md).

**Why we chose it.**  
Containerization is mandatory; we go further and run the product on **Kubernetes** (local **k3d**, Kustomize overlays for local/staging/prod) so the same declarative stack we demo locally is the one we can take toward cloud, instead of a Compose-only demo path.

**Technical challenges it addresses.**  
Multi-service deploy (`web`, `internal`, `backend`, migrate Job), environment parity via overlays, HTTPS at Ingress (cert-manager locally), image import into the cluster, and a single-command operator flow (`make apps-up` / `tools/composer`).

**Value to the project.**  
Reliable restarts and service discovery, TLS for browser→API as required, clearer isolation between apps, and a documented one-command bring-up for evaluation and day-to-day work.

**Why Major (2 pts).**  
Substantial surface: base manifests + multi-env Kustomize, Traefik Ingress + cert-manager TLS, k3d bootstrap, migrate Job, local Postgres overlay, and a custom Go `composer` CLI — not a trivial wrapper around `docker compose up`.

**Implementation (high level).**  
Manifests under `infra/k8s/`; lifecycle via root `Makefile` and `bin/composer` (`apps-up`, `tls-up`, `images`, `seed`, `status`, `down` / `down-wipe`).
