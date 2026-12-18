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

variable "atlas_org_id" {
  description = "MongoDB Atlas organization that owns the project lorewyrm"
  type        = string
}

variable "cluster_egress_ip" {
  description = "Public IPv4 of the k3s node, the source address of the server pods (output k3s_ip in infrastructure-as-code)"
  type        = string
  default     = "46.224.149.126"
}

variable "mailtrap_api_token" {
  description = "Mailtrap Sending API token with access to the sending domain, the SMTP password"
  type        = string
  sensitive   = true

  validation {
    condition     = var.mailtrap_api_token != ""
    error_message = "Set the GitHub secret MAILTRAP_API_TOKEN (TF_VAR_mailtrap_api_token)."
  }
}

variable "mail_from" {
  description = "Sender address on the domain verified in Mailtrap Sending"
  type        = string

  validation {
    condition     = can(regex("^[^@\\s]+@[^@\\s]+$", var.mail_from))
    error_message = "Set the GitHub variable MAIL_FROM (TF_VAR_mail_from) to an email address."
  }
}
