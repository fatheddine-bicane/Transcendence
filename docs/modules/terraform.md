# Module of Choice (Minor): Terraform Infrastructure as Code

**Category:** Modules of choice  
**Type:** Minor (1 point)  
**Status:** Implemented for DigitalOcean (DOKS, Managed Postgres, Spaces, VPC) + Cloudflare (DNS, Origin CA TLS) + Kubernetes bootstrap

---

## Why we chose this module

Running Kubernetes in the cloud requires more than application manifests: the cluster itself, private networking, managed database, object storage, DNS, TLS certificates, and cluster secrets all have to be provisioned and wired together. Instead of clicking through the DigitalOcean and Cloudflare dashboards manually, we codified the entire cloud infrastructure in **Terraform** (`infra/terraform/`) so staging and production environments are reproducible, version-controlled, and destroyable in one command.

---

## Technical challenges it addresses

| Challenge                                   | How Terraform addresses it                                                                                                                                                                                             |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reproducible cloud environments             | Parameterized `environment` (`staging` / `production`) in `variables.tf` and `locals.tf` scales node pools, DB nodes, DNS hostnames, and Spaces buckets from one codebase                                              |
| Private network & DB security               | Provisions a DigitalOcean VPC, binds both DOKS and Managed Postgres 18 to it, and restricts Postgres access via `digitalocean_database_firewall` to only the DOKS cluster                                              |
| Single-apply Ingress + DNS wiring           | Deploys `ingress-nginx` (`type: LoadBalancer`, `wait_for_load_balancer = true`) via the `kubernetes` provider and feeds the resulting external IP directly into `cloudflare_record` `A` records                        |
| Automated Origin TLS without `cert-manager` | Generates an RSA key + CSR (`tls` provider), requests a 15-year Cloudflare Origin CA certificate (`cloudflare_origin_ca_certificate`), and writes it to `Secret/nafs-ingress-tls` for Cloudflare **Full (strict)** SSL |
| Zero manual secret copying into Kubernetes  | Injects `DATABASE_URL` (with `?uselibpqcompat=true&sslmode=require`), `POSTGRES_*`, `JWT_SECRET_KEY` (auto-generated via `random_password` if omitted), and Spaces credentials directly into `Secret/nafs-apps-db`     |
| Shared remote state                         | Stores Terraform state in DigitalOcean Spaces (`backend "s3"`) with `terraform.tfvars` gitignored                                                                                                                      |

---

## How it adds value to the project

- **Repeatability:** Recreating staging or spinning up production takes a single `terraform apply` instead of error-prone manual cloud setup.
- **Security by default:** Managed Postgres is isolated inside the VPC with a cluster firewall; TLS between Cloudflare and the origin LoadBalancer is encrypted end-to-end; secrets are never committed to Git.
- **Clean separation of concerns:** Terraform owns cloud infrastructure, DNS, Origin TLS, `ingress-nginx`, and infrastructure secrets (`infra/terraform/`); Kustomize + GitHub Actions own application workloads (`infra/k8s/` + `.github/workflows/deploy-staging.yaml`).

---

## Why this deserves Minor module status (1 point)

Per subject, a custom **Minor** module must demonstrate technical skill, creativity, and meaningful value to the project:

1. **Multi-provider orchestration** — coordinates `digitalocean`, `cloudflare`, `kubernetes`, `tls`, and `random` providers in a single dependency graph.
2. **End-to-end cloud-to-cluster wiring** — bridges cloud provisioning (DOKS, Managed Postgres 18, Spaces, VPC) with Cloudflare DNS/Origin CA and in-cluster Kubernetes resources (`ingress-nginx`, `nafs-apps` namespace, Secrets).
3. **Production-oriented practices** — remote S3-compatible state backend, sensitive variable handling, input validation, and environment-aware sizing/naming.

---

## Implementation overview

| File                                                                                                                    | Purpose                                                                                                    |
| ----------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| [`infra/terraform/providers.tf`](../../infra/terraform/providers.tf)                                                    | Providers (`digitalocean`, `cloudflare`, `kubernetes`, `tls`, `random`) and DO Spaces remote state backend |
| [`infra/terraform/vpc.tf`](../../infra/terraform/vpc.tf)                                                                | Environment-scoped DigitalOcean VPC                                                                        |
| [`infra/terraform/main.tf`](../../infra/terraform/main.tf)                                                              | DOKS Kubernetes cluster (`digitalocean_kubernetes_versions` auto-lookup, environment-based node sizing)    |
| [`infra/terraform/database.tf`](../../infra/terraform/database.tf)                                                      | Managed PostgreSQL 18 cluster, database, UTC config, and DOKS-only firewall                                |
| [`infra/terraform/storage.tf`](../../infra/terraform/storage.tf)                                                        | Private DigitalOcean Spaces bucket (`nafscare-staging` / `nafscare-production`)                            |
| [`infra/terraform/nginx.tf`](../../infra/terraform/nginx.tf)                                                            | Plain-resource `ingress-nginx` controller, RBAC, `IngressClass`, and `LoadBalancer` Service                |
| [`infra/terraform/dns_tls.tf`](../../infra/terraform/dns_tls.tf)                                                        | Proxied Cloudflare `A` records and 15-year Cloudflare Origin CA certificate                                |
| [`infra/terraform/k8s_secrets.tf`](../../infra/terraform/k8s_secrets.tf)                                                | `nafs-apps` namespace, `nafs-apps-db` Secret, and `nafs-ingress-tls` TLS Secret                            |
| [`infra/terraform/variables.tf`](../../infra/terraform/variables.tf) & [`outputs.tf`](../../infra/terraform/outputs.tf) | Input validation, defaults, and sensitive/non-sensitive outputs (`kubeconfig`, `ingress_lb_ip`, `domains`) |
