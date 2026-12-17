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
  description = "digital ocean k8s version"
  default     = "1.37.2-do.3"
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