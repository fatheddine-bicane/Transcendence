resource "digitalocean_spaces_bucket" "nafsapps" {
  name   = local.resource_name
  region = var.do_region
  acl    = "private"
}
