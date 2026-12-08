# Admin API through a port-forward to the Keycloak service: the public /admin path is behind Cloudflare Access.
provider "keycloak" {
  url           = var.keycloak_admin_url
  realm         = "master"
  client_id     = "terraform"
  client_secret = var.keycloak_terraform_client_secret
}
