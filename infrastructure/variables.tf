variable "keycloak_admin_url" {
  description = "Keycloak as Terraform reaches it: kubectl port-forward svc/keycloak-keycloakx-http 18080:80 -n keycloak"
  type        = string
  default     = "http://127.0.0.1:18080"
}

variable "keycloak_terraform_client_secret" {
  description = "Secret of the service account client \"terraform\" in the master realm"
  type        = string
  sensitive   = true
}

variable "keycloak_public_url" {
  description = "Public URL of Keycloak, the issuer prefix of every realm"
  type        = string
  default     = "https://auth.lehmamic.ch"
}

variable "hostname" {
  description = "Public hostname of the DM Tool (DNS and tunnel route in the infrastructure-as-code repo)"
  type        = string
  default     = "lorewyrm.lehmamic.ch"
}
