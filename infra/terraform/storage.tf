resource "digitalocean_spaces_bucket" "nafsapps" {
  name   = local.resource_name
  region = var.do_region
  acl    = "private"
}

resource "digitalocean_spaces_bucket_cors_configuration" "nafsapps" {
  bucket = digitalocean_spaces_bucket.nafsapps.name
  region = var.do_region

  cors_rule {
    allowed_headers = ["*"]
    allowed_methods = ["GET", "HEAD", "PUT", "POST", "DELETE"]
    allowed_origins = [
      for host in local.app_hosts : "https://${host}"
      if !startswith(host, "api")
    ]
    max_age_seconds = 3000
  }
}
