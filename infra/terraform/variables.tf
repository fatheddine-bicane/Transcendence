# Set the variable value in *.tfvars file
# or using -var="do_token=..." CLI option
variable "do_token" {
  sensitive = true
}

variable "do_region" {
  type        = string
  description = "region for digital ocean resources"
  default     = "ams3"
}

variable "do_project_name" {
  type        = string
  description = "digital ocean project name"
  default     = "nafscare"
}

variable "db_name" {
  type        = string
  description = "digital ocean db name"
  default     = "nafscare"
}

variable "k8s_version" {
  type        = string
  description = "digital ocean k8s version (auto-selects latest if empty)"
  default     = ""
}

variable "environment" {
  type        = string
  description = "deployment environment"
  default     = "staging"

  validation {
    condition     = contains(["production", "staging"], var.environment)
    error_message = "environment must be \"production\" or \"staging\"."
  }
}

variable "spaces_access_id" {
  type        = string
  description = "DigitalOcean Spaces access key ID"
  sensitive   = true
}

variable "spaces_secret_key" {
  type        = string
  description = "DigitalOcean Spaces secret access key"
  sensitive   = true
}

variable "cloudflare_api_token" {
  type        = string
  description = "Cloudflare API token (Zone DNS Edit + Origin CA)"
  sensitive   = true
}

variable "cloudflare_zone_id" {
  type        = string
  description = "Cloudflare Zone ID for the domain"
  default     = "da3f3c36687908c1a8b07c58da17d8b9"
}

variable "cloudflare_account_id" {
  type        = string
  description = "Cloudflare Account ID"
  default     = "55ee06f58eaa57c18d4b263f2ecab591"
}

variable "domain_name" {
  type        = string
  description = "Root domain managed on Cloudflare"
  default     = "nafscare.casa"
}

variable "jwt_secret_key" {
  type        = string
  description = "JWT signing secret for backend (auto-generated if empty)"
  sensitive   = true
  default     = ""
}

variable "app_namespace" {
  type        = string
  description = "Kubernetes namespace for application workloads"
  default     = "nafs-apps"
}