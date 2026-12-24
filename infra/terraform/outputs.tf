output "kubeconfig" {
  value     = digitalocean_kubernetes_cluster.nafsapps.kube_config[0].raw_config
  sensitive = true
}

output "cluster_id" {
  value = digitalocean_kubernetes_cluster.nafsapps.id
}

output "cluster_endpoint" {
  value = digitalocean_kubernetes_cluster.nafsapps.endpoint
}

output "cluster_status" {
  value = digitalocean_kubernetes_cluster.nafsapps.status
}

output "vpc_uuid" {
  value = digitalocean_kubernetes_cluster.nafsapps.vpc_uuid
}

output "node_pool_id" {
  value = digitalocean_kubernetes_cluster.nafsapps.node_pool[0].id
}


output "node_pool_count" {
  value = digitalocean_kubernetes_cluster.nafsapps.node_pool[0].actual_node_count
}

output "db_host" {
  value     = digitalocean_database_cluster.nafsapps.private_host
  sensitive = true
}

output "db_port" {
  value     = digitalocean_database_cluster.nafsapps.port
  sensitive = true
}

output "db_name" {
  value     = digitalocean_database_db.nafsapps.name
  sensitive = true
}

output "db_user" {
  value     = digitalocean_database_cluster.nafsapps.user
  sensitive = true
}

output "db_pass" {
  value     = digitalocean_database_cluster.nafsapps.password
  sensitive = true
}

output "ingress_lb_ip" {
  value = kubernetes_service_v1.ingress_nginx_controller.status[0].load_balancer[0].ingress[0].ip
}

output "domains" {
  value = [for host in local.app_hosts : "https://${host}"]
}