# Module of Choice (Major): Kubernetes Orchestration

**Category:** Modules of choice  
**Type:** Major (2 points)  
**Status:** Implemented for local (k3d) and cloud staging (DOKS), with prod overlay ready

Operational how-to (bring-up, hosts, TLS, Make targets): [docs/devops/local-k8s.md](../devops/local-k8s.md).

---

## Why we chose this module

Mandatory deployment already requires containerization and a single-command bring-up. We deliberately went further and made **Kubernetes the primary runtime** for the whole stack (frontend apps, API, migrations, ingress, local DB), instead of stopping at Docker Compose alone.

Reasons:

1. **Same shape from laptop to cloud** — local (k3d), staging, and production share one Kustomize base with environment overlays, so we practice real multi-environment delivery instead of “Compose for demo, something else later.”
2. **Fits a multi-service product** — Nafs runs patient UI (`web`), internal UI (`internal`), API (`backend`), DB migrations as Jobs, and HTTPS ingress. Orchestration, health, restarts, and routing matter more than a single container process.
3. **Industry-relevant DevOps skill** — scheduling, Services, Ingress, Secrets, Jobs, overlays, and TLS via cert-manager are skills we want to demonstrate and defend at evaluation.
4. **Complements other DevOps modules** — ELK / Prometheus–Grafana and microservice-style backends sit naturally on top of a cluster rather than a flat Compose network.

---

## Technical challenges it addresses

| Challenge                                                  | How Kubernetes (in this repo) addresses it                                                                            |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Running several apps with clear boundaries                 | Separate Deployments/Services for `web`, `internal`, `backend`, plus a migrate Job                                    |
| Environment parity (local vs staging vs prod)              | Kustomize base + overlays (`local` / `staging` / `prod`): image tags, pull policy, ingress hosts, local-only Postgres |
| HTTPS for browser → backend (subject requirement)          | Traefik Ingress on `websecure` + cert-manager Certificate → TLS Secret (self-signed locally)                          |
| One-command local stack                                    | `make apps-up` / `composer apps-up`: cluster, TLS, image build/import, apply, wait                                    |
| Schema changes without baking migrate into the API process | Dedicated `backend-migrate` Job applied with the overlay                                                              |
| Local vs managed data stores                               | In-cluster Postgres only in `overlays/local`; staging/prod expect managed Postgres (no local StatefulSet)             |
| Repeatable cluster lifecycle                               | k3d config + `composer` CLI (`cluster-up`, `down`, `down-wipe`, `status`, `kustomize-check`)                          |

These are non-trivial relative to “`docker compose up` and expose ports”: we own manifests, overlays, TLS issuance, image import into the cluster, and a Go tooling layer that encodes the operator workflow.

---

## How it adds value to the project

- **Reliability:** Pods restart on failure; Services provide stable in-cluster DNS; readiness/liveness patterns keep bad revisions from taking traffic once probes are wired.
- **Security posture:** Secrets stay out of the image; TLS terminates at ingress for public entrypoints; overlays keep prod hostnames and pull policies explicit.
- **Developer experience:** One documented path (`make apps-up` + `/etc/hosts` for `*.localhost`) to exercise the real product URLs over HTTPS.
- **Scalability path:** Replica counts, resource limits, and future HPA/NetworkPolicy can grow without rewriting the app architecture.
- **Evaluation clarity:** Peers can inspect `infra/k8s/`, run the Make targets, and verify Ingress hosts (`app` / `api` / `internal` / future Kibana) rather than a one-off script.

---

## Why this deserves Major module status (2 points)

Per the subject, a custom **Major** module must be substantial, technically complex, justified, and relevant — not a trivial add-on.

This module qualifies because it includes:

1. **Full application packaging for Kubernetes** — Deployments, Services, Namespace, Ingress, migrate Job, and local Postgres PVC/Service where needed.
2. **Multi-environment Kustomize design** — shared base with patches for hosts, image tags, and pull policy across `local` / `staging` / `prod`.
3. **TLS automation** — cert-manager install path, self-signed ClusterIssuer, Ingress Certificate/Secret for local HTTPS on `:8443`.
4. **Custom operator tooling** — `tools/composer` Go CLI + root Makefile wrapping cluster lifecycle, image import, apply, seed (port-forward + Prisma), status, and wipe.
5. **Local cluster bootstrap** — k3d cluster config aligned with Traefik and host-based routing for `*.localhost`.

Taken together, this is orchestration + GitOps-style manifests + TLS + DX tooling, which is clearly above a minor “extra script” and is central to how the product is run and demoed.

---

## Implementation overview

| Area                 | Location                                                                     |
| -------------------- | ---------------------------------------------------------------------------- |
| Cluster bootstrap    | `infra/k8s/cluster/k3d-config.yaml`                                          |
| App base manifests   | `infra/k8s/apps/base/`                                                       |
| Environment overlays | `infra/k8s/apps/overlays/{local,staging,prod}/`                              |
| Local TLS issuer     | `infra/k8s/cert-manager/`                                                    |
| Operator CLI         | `tools/composer/` → `bin/composer`                                           |
| Entry commands       | Root `Makefile` (`apps-up`, `tls-up`, `images`, `seed`, `status`, `down`, …) |

**Bring-up (local):**

```bash
make apps-up
make seed    # optional demo users
make status
```

Details: [local-k8s.md](../devops/local-k8s.md).

---

## Benefits (summary for evaluation)

- **Consistency** — same declarative model locally and toward cloud.
- **Isolation** — namespaces and per-service workloads.
- **HTTPS by default** for external routes (subject technical requirement).
- **Operability** — status, wipe, overlay render checks, and documented reset paths.
- **Room to grow** — monitoring, logging, and more services plug into the same cluster model.

---

## Out of scope / honesty notes

- Local (`k3d` + Traefik + `cert-manager` + in-cluster Postgres/Mailpit) and cloud staging (`DOKS` + `ingress-nginx` + Cloudflare Origin CA + Managed Postgres + Resend SMTP, deployed via `.github/workflows/deploy-staging.yaml`) are implemented; the `prod` overlay mirrors `staging` and can be activated when production DNS/secrets are provisioned.
- Compose may still exist for narrow backend-only workflows; **Kubernetes is the chosen primary deployment path** for the integrated product and this Major module claim.
