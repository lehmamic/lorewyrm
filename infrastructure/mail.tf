# Mailtrap Sending: Keycloak (both realms) and the server send through the same SMTP endpoint.
# The deploy workflow builds the connection string of the server from the same token and sender.
locals {
  mailtrap_smtp_host     = "live.smtp.mailtrap.io"
  mailtrap_smtp_port     = 587
  mailtrap_smtp_username = "api"
}
