locals {
  mongodb_database = "dmtool"
}

resource "mongodbatlas_project" "lorewyrm" {
  name   = "lorewyrm"
  org_id = var.atlas_org_id
}

# Not used by the server any more, kept for a while as the way back.
# M0: free shared tier, no backups. Frankfurt is the AWS region closest to the k3s node in Nuremberg.
resource "mongodbatlas_advanced_cluster" "lorewyrm" {
  project_id   = mongodbatlas_project.lorewyrm.id
  name         = "lorewyrm"
  cluster_type = "REPLICASET"

  replication_specs = [{
    region_configs = [{
      provider_name         = "TENANT"
      backing_provider_name = "AWS"
      region_name           = "EU_CENTRAL_1"
      priority              = 7
      electable_specs = {
        instance_size = "M0"
      }
    }]
  }]
}

data "terraform_remote_state" "cluster" {
  backend = "remote"

  config = {
    organization = "lehmamic"
    workspaces   = { name = "infrastructure-as-code" }
  }
}

# The database of the server runs in the cluster and is set up there
data "terraform_remote_state" "platform" {
  backend = "remote"

  config = {
    organization = "lehmamic"
    workspaces   = { name = "platform" }
  }
}

moved {
  from = mongodbatlas_project_ip_access_list.k3s
  to   = mongodbatlas_project_ip_access_list.k3s["k3s-server-1"]
}

resource "mongodbatlas_project_ip_access_list" "k3s" {
  for_each = data.terraform_remote_state.cluster.outputs.k3s_node_ips

  project_id = mongodbatlas_project.lorewyrm.id
  ip_address = each.value
  comment    = "k3s node (Hetzner)"
}

resource "random_password" "mongodb_server" {
  length  = 40
  special = false
}

resource "mongodbatlas_database_user" "server" {
  project_id         = mongodbatlas_project.lorewyrm.id
  auth_database_name = "admin"
  username           = "lorewyrm-server"
  password           = random_password.mongodb_server.result

  roles {
    role_name     = "readWrite"
    database_name = local.mongodb_database
  }

  scopes {
    name = mongodbatlas_advanced_cluster.lorewyrm.name
    type = "CLUSTER"
  }
}
