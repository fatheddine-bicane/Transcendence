resource "digitalocean_database_postgresql_config" "nafsapps" {
  cluster_id = digitalocean_database_cluster.nafsapps.id
  timezone   = "UTC"
}

resource "digitalocean_database_db" "nafsapps" {
  cluster_id = digitalocean_database_cluster.nafsapps.id
  name       = var.db_name
}

resource "digitalocean_database_cluster" "nafsapps" {
  name                  = "${local.resource_name}-postgresql-cluster"
  engine                = "pg"
  version               = "18"
  size                  = "db-s-1vcpu-1gb"
  region                = var.do_region
  node_count            = local.is_production ? 2 : 1
  private_network_uuid  = digitalocean_vpc.nafsapps.id
}

resource "digitalocean_database_firewall" "nafsapps" {
  cluster_id = digitalocean_database_cluster.nafsapps.id

  rule {
    type  = "k8s"
    value = digitalocean_kubernetes_cluster.nafsapps.id
  }
}