data "digitalocean_kubernetes_versions" "nafs" {}

resource "digitalocean_kubernetes_cluster" "nafsapps" {
  name     = "${local.resource_name}-cluster"
  region   = var.do_region
  version  = var.k8s_version != "" ? var.k8s_version : data.digitalocean_kubernetes_versions.nafs.latest_version
  vpc_uuid = digitalocean_vpc.nafsapps.id
  ha       = false

  node_pool {
    name       = "${local.resource_name}-pool"
    size       = local.is_production ? "s-2vcpu-4gb" : "s-2vcpu-2gb"
    node_count = local.is_production ? 4 : 2
  }
}