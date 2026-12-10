# Mailtrap Sending: Keycloak (both realms) and the server send through the same SMTP endpoint
locals {
  mailtrap_smtp_host     = "live.smtp.mailtrap.io"
  mailtrap_smtp_port     = 587
  mailtrap_smtp_username = "api"
}
