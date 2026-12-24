resource "random_password" "jwt_secret" {
  length  = 48
  special = false
}

resource "kubernetes_namespace_v1" "nafs_apps" {
  metadata {
    name = var.app_namespace
    labels = {
      "app.kubernetes.io/part-of"   = "nafs"
      "app.kubernetes.io/component" = "apps"
    }
  }
}

resource "kubernetes_secret_v1" "nafs_apps_db" {
  metadata {
    name      = "nafs-apps-db"
    namespace = kubernetes_namespace_v1.nafs_apps.metadata[0].name
  }

  data = {
    POSTGRES_HOST         = digitalocean_database_cluster.nafsapps.private_host
    POSTGRES_USER         = digitalocean_database_cluster.nafsapps.user
    POSTGRES_DB           = digitalocean_database_db.nafsapps.name
    DATABASE_URL          = "postgresql://${digitalocean_database_cluster.nafsapps.user}:${digitalocean_database_cluster.nafsapps.password}@${digitalocean_database_cluster.nafsapps.private_host}:${digitalocean_database_cluster.nafsapps.port}/${digitalocean_database_db.nafsapps.name}?uselibpqcompat=true&sslmode=require"
    JWT_SECRET_KEY        = var.jwt_secret_key != "" ? var.jwt_secret_key : random_password.jwt_secret.result
    AWS_ACCESS_KEY_ID     = var.spaces_access_id
    AWS_SECRET_ACCESS_KEY = var.spaces_secret_key
  }
}

resource "kubernetes_secret_v1" "nafs_ingress_tls" {
  metadata {
    name      = "nafs-ingress-tls"
    namespace = kubernetes_namespace_v1.nafs_apps.metadata[0].name
  }

  type = "kubernetes.io/tls"

  data = {
    "tls.crt" = cloudflare_origin_ca_certificate.nafs.certificate
    "tls.key" = tls_private_key.origin_ca.private_key_pem
  }
}
