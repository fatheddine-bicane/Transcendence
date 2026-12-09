locals {
  # Naming convention
  resource_name = "${var.do_project_name}-${var.environment}"

  # Environmental deployment settings
  is_production      = var.environment == "production"
  is_staging         = var.environment == "staging"
}
