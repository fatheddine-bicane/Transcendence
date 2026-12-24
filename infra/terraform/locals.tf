locals {
  # Naming convention
  resource_name = "${var.do_project_name}-${var.environment}"

  # Environmental deployment settings
  is_production = var.environment == "production"
  is_staging    = var.environment == "staging"

  # DNS naming aligned with Kustomize overlays (single-level subdomains for Cloudflare Universal SSL)
  env_suffix = local.is_production ? "" : "-${var.environment}"
  app_hosts = [
    "app${local.env_suffix}.${var.domain_name}",
    "internal${local.env_suffix}.${var.domain_name}",
    "api${local.env_suffix}.${var.domain_name}",
  ]
}
