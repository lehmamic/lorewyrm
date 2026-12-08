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
