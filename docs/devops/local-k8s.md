# Local Kubernetes (k3d) with composer

Bootstrap the local apps stack with the Go CLI (`tools/composer`) via the root `Makefile`. Default overlay is `local` (`*.localhost` on HTTPS port `8443`).

Evaluation justification for this Major **Module of choice** (why / challenges / value / 2 pts): [docs/modules/kubernetes.md](../modules/kubernetes.md).

## Prerequisites

- Docker
- [k3d](https://k3d.io/) and `kubectl`
- Go (to build `bin/composer`)
- For `make seed`: `backend/node_modules` (`cd backend && npm ci`)

## `/etc/hosts`

Browsers and tools do **not** always resolve `app.localhost` to loopback by themselves. Add:

```text
127.0.0.1 app.localhost api.localhost internal.localhost kibana.localhost
```

| Host | Service |
| --- | --- |
| `https://app.localhost:8443` | web (patient UI) |
| `https://internal.localhost:8443` | internal UI |
| `https://api.localhost:8443` | backend API |
| `https://kibana.localhost:8443` | Kibana (Phase 2) |

Use HTTPS on `:8443` only (no HTTP redirect Ingress).

Edit with:

```bash
sudo $EDITOR /etc/hosts
```

## Local TLS (cert-manager)

`make apps-up` / `make tls-up` installs **cert-manager**, applies a self-signed `ClusterIssuer`, and issues `Certificate/nafs-ingress-tls` → `Secret/nafs-ingress-tls` for Traefik.

Local-only flow: **self-signed ClusterIssuer → Ingress Certificate → TLS Secret**. Use `curl -k` (browsers will warn; that's expected for a self-signed leaf).

In-cluster **Postgres** is also local-only (`overlays/local/postgres.yaml`). Staging/prod use DigitalOcean Managed Postgres via Terraform (no StatefulSet in those overlays).

Public/cloud TLS is planned via **Cloudflare** (proxied), not cert-manager on DOKS — see the Terraform deploy plan.

## Quick start

```bash
# Full local bring-up: cluster, secret, TLS, images, apply, wait
make apps-up

# Seed demo users (password: Password123! — see backend/prisma/seed.ts)
make seed

make status
curl -kI https://api.localhost:8443/health
curl -kI https://app.localhost:8443/api/health
curl -kI https://internal.localhost:8443/api/health
```

If images are already imported:

```bash
make apps-up SKIP_IMAGES=1
```

If image pulls fail inside the cluster (`FailedCreatePodSandBox` / cannot fetch from Docker Hub):

```bash
make down-wipe
make apps-up
```

## Makefile / composer commands

`make <target>` builds `bin/composer` when sources change, then runs it.

| Make target | Composer command | What it does |
| --- | --- | --- |
| `make cluster-up` | `cluster-up` | Create k3d cluster `nafs` if missing, or start it if stopped |
| `make tls-up` | `tls-up` | cert-manager + self-signed issuer + Ingress Certificate |
| `make images` | `images` | Build `nafs-*:local` and `k3d image import` |
| `make apps-up` / `make up` | `apps-up` | Full local bootstrap + apply overlay |
| `make seed` | `seed` | Port-forward Postgres and run Prisma seed |
| `make status` | `status` | Pods/services/ingress + smoke curl hints |
| `make down` | `down` | Delete overlay (+ local PVCs) |
| `make down-wipe` | `down -wipe` | `down` + delete k3d cluster |
| `make kustomize-check` | `kustomize-check` | Render `local`/`staging`/`prod` (no apply) |

Direct CLI:

```bash
make composer          # build bin/composer
./bin/composer help
./bin/composer apps-up -skip-images
./bin/composer tls-up -overlay local
```

Useful flags: `-overlay`, `-namespace`, `-cluster`, `-k3d-config`, `-skip-images`, `-wipe`, `-seed-port`.

## Reset

```bash
make down          # remove apps resources + local PVCs; keep cluster
make apps-up

# or wipe the cluster entirely
make down-wipe
make apps-up
```
