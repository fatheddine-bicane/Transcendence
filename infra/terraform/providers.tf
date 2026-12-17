terraform {
  required_providers {
    digitalocean = {
      source  = "digitalocean/digitalocean"
      version = "~> 2.0"
    }
  }

  backend "s3" {
    endpoints = {
      s3 = "https://ams3.digitaloceanspaces.com"
    }
    bucket                      = "nafs-tfstate"
    key                         = "staging/terraform.tfstate"
    region                      = "us-east-1" # required by the S3 client; Spaces ignores AWS regions
    skip_credentials_validation = true
    skip_metadata_api_check     = true
    skip_requesting_account_id  = true
    skip_s3_checksum            = true
    use_path_style              = false
  }
}

# Configure the DigitalOcean Provider
provider "digitalocean" {
  token = var.do_token
}
