output "issuers" {
  value = { for key, realm in local.realms : key => "${var.keycloak_public_url}/realms/${realm.realm}" }
}

output "web_client_secrets" {
  value     = { for key, secret in random_password.web_client_secret : key => secret.result }
  sensitive = true
}

output "local_test_user_password" {
  value     = random_password.local_test_user.result
  sensitive = true
}

output "mongodb_connection_string" {
  description = "Value of the deploy parameter dmtool (ConnectionStrings__dmtool)"
  value = format(
    "mongodb+srv://%s:%s@%s/%s?retryWrites=true&w=majority&appName=lorewyrm",
    mongodbatlas_database_user.server.username,
    random_password.mongodb_server.result,
    trimprefix(mongodbatlas_advanced_cluster.lorewyrm.connection_strings.standard_srv, "mongodb+srv://"),
    local.mongodb_database,
  )
  sensitive = true
}

output "mail_connection_string" {
  description = "Value of the deploy parameter mail (ConnectionStrings__mail)"
  value = format(
    "Endpoint=smtp://%s:%d;Username=%s;Password=%s;From=%s;FromName=Lorewyrm",
    local.mailtrap_smtp_host,
    local.mailtrap_smtp_port,
    local.mailtrap_smtp_username,
    var.mailtrap_api_token,
    var.mail_from,
  )
  sensitive = true
}
