resource "digitalocean_vpc" "nafsapps" {
  name   = "${local.resource_name}-vpc"
  region = var.do_region
}