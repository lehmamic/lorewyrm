# Admin API through a port-forward to the Keycloak service: the public /admin path is behind Cloudflare Access.
provider "keycloak" {
  url           = var.keycloak_admin_url
  realm         = "master"
  client_id     = "terraform"
  client_secret = var.keycloak_terraform_client_secret
}

# Only still here to delete the former database. Service account from the environment: MONGODB_ATLAS_CLIENT_ID and MONGODB_ATLAS_CLIENT_SECRET.
provider "mongodbatlas" {}
