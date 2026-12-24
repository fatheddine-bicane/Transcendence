resource "cloudflare_record" "apps" {
  for_each = toset(local.app_hosts)

  zone_id = var.cloudflare_zone_id
  name    = each.value
  type    = "A"
  content = kubernetes_service_v1.ingress_nginx_controller.status[0].load_balancer[0].ingress[0].ip
  proxied = true
  ttl     = 1
}

resource "tls_private_key" "origin_ca" {
  algorithm = "RSA"
  rsa_bits  = 2048
}

resource "tls_cert_request" "origin_ca" {
  private_key_pem = tls_private_key.origin_ca.private_key_pem

  subject {
    common_name = "*.${var.domain_name}"
  }

  dns_names = local.app_hosts
}

resource "cloudflare_origin_ca_certificate" "nafs" {
  csr                = tls_cert_request.origin_ca.cert_request_pem
  hostnames          = local.app_hosts
  request_type       = "origin-rsa"
  requested_validity = 5475 # 15 years
}
