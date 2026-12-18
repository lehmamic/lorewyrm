# One realm for production and one for local development against the same Keycloak.
locals {
  realms = {
    prd = {
      realm        = "lorewyrm"
      display_name = "Lorewyrm"
      web_origins  = ["https://${var.hostname}"]
    }
    local = {
      realm        = "lorewyrm-local"
      display_name = "Lorewyrm (local)"
      # Vite dev server (proxies /bff and /signin-oidc to the API) and the API on its own
      web_origins = ["http://localhost:5173", "http://localhost:5280"]
    }
  }

  # Studio signs in through the system browser with a loopback redirect (RFC 8252)
  studio_redirect_uris = ["http://127.0.0.1:47813/callback"]
}

resource "keycloak_realm" "realm" {
  for_each = local.realms

  realm        = each.value.realm
  enabled      = true
  display_name = each.value.display_name

  login_with_email_allowed = true
  duplicate_emails_allowed = false
  reset_password_allowed   = true
  remember_me              = true
  # Self-registration with the email as username, confirmed by a mail
  registration_allowed           = true
  registration_email_as_username = true
  verify_email                   = true

  smtp_server {
    host              = local.mailtrap_smtp_host
    port              = local.mailtrap_smtp_port
    from              = var.mail_from
    from_display_name = each.value.display_name
    starttls          = true

    auth {
      username = local.mailtrap_smtp_username
      password = var.mailtrap_api_token
    }
  }

  access_token_lifespan    = "5m"
  sso_session_idle_timeout = "30m"
  sso_session_max_lifespan = "10h"

  internationalization {
    supported_locales = ["en", "de"]
    default_locale    = "en"
  }

  # Registration is public, so slow down password guessing
  security_defenses {
    brute_force_detection {
      max_login_failures         = 10
      wait_increment_seconds     = 60
      max_failure_wait_seconds   = 900
      failure_reset_time_seconds = 43200
    }
  }
}

# The API accepts only tokens issued for it ("aud": "lorewyrm-api")
resource "keycloak_openid_client_scope" "api" {
  for_each = local.realms

  realm_id               = keycloak_realm.realm[each.key].id
  name                   = "lorewyrm-api"
  description            = "Access to the DM Tool API (GraphQL and MCP)"
  include_in_token_scope = true
}

resource "keycloak_openid_audience_protocol_mapper" "api" {
  for_each = local.realms

  realm_id                 = keycloak_realm.realm[each.key].id
  client_scope_id          = keycloak_openid_client_scope.api[each.key].id
  name                     = "lorewyrm-api-audience"
  included_custom_audience = "lorewyrm-api"
  add_to_id_token          = false
  add_to_access_token      = true
}

# May act on the whole installation, for example upload content packs. In production it is assigned by hand.
resource "keycloak_role" "administrator" {
  for_each = local.realms

  realm_id    = keycloak_realm.realm[each.key].id
  name        = "administrator"
  description = "Administrator of the DM Tool"
}

# The access token carries the realm roles through the scope "roles", the ID token of the web session does not
resource "keycloak_openid_user_realm_role_protocol_mapper" "api" {
  for_each = local.realms

  realm_id            = keycloak_realm.realm[each.key].id
  client_scope_id     = keycloak_openid_client_scope.api[each.key].id
  name                = "lorewyrm-realm-roles"
  claim_name          = "realm_access.roles"
  multivalued         = true
  add_to_id_token     = true
  add_to_access_token = false
  add_to_userinfo     = false
}

resource "random_password" "web_client_secret" {
  for_each = local.realms

  length  = 48
  special = false
}

# Web app: the API is its backend-for-frontend and signs in with the authorization code flow
resource "keycloak_openid_client" "web" {
  for_each = local.realms

  realm_id      = keycloak_realm.realm[each.key].id
  client_id     = "lorewyrm-web"
  name          = "DM Tool web app"
  enabled       = true
  access_type   = "CONFIDENTIAL"
  client_secret = random_password.web_client_secret[each.key].result

  standard_flow_enabled        = true
  direct_access_grants_enabled = false
  implicit_flow_enabled        = false
  service_accounts_enabled     = false
  pkce_code_challenge_method   = "S256"

  root_url                        = each.value.web_origins[0]
  valid_redirect_uris             = [for origin in each.value.web_origins : "${origin}/signin-oidc"]
  valid_post_logout_redirect_uris = [for origin in each.value.web_origins : "${origin}/signout-callback-oidc"]
}

# Studio (Electron): public client with PKCE, tokens stay in the main process
resource "keycloak_openid_client" "studio" {
  for_each = local.realms

  realm_id    = keycloak_realm.realm[each.key].id
  client_id   = "lorewyrm-studio"
  name        = "Lorewyrm Studio"
  enabled     = true
  access_type = "PUBLIC"

  standard_flow_enabled        = true
  direct_access_grants_enabled = false
  implicit_flow_enabled        = false
  pkce_code_challenge_method   = "S256"

  valid_redirect_uris             = local.studio_redirect_uris
  valid_post_logout_redirect_uris = local.studio_redirect_uris
}

resource "keycloak_client_scope_assignments" "clients" {
  for_each = {
    for pair in setproduct(keys(local.realms), ["web", "studio"]) : "${pair[0]}-${pair[1]}" => {
      realm  = pair[0]
      client = pair[1] == "web" ? keycloak_openid_client.web[pair[0]].id : keycloak_openid_client.studio[pair[0]].id
    }
  }

  realm_id  = keycloak_realm.realm[each.value.realm].id
  client_id = each.value.client

  default_scopes = [
    "basic",
    "profile",
    "email",
    "roles",
    "web-origins",
    "acr",
    keycloak_openid_client_scope.api[each.value.realm].name,
  ]
  optional_scopes = ["offline_access"]
}

# Test user for local development: terraform output -raw local_test_user_password
resource "random_password" "local_test_user" {
  length  = 24
  special = false
}

resource "keycloak_user" "local_test" {
  realm_id       = keycloak_realm.realm["local"].id
  username       = "test@lorewyrm.local"
  email          = "test@lorewyrm.local"
  email_verified = true
  first_name     = "Test"
  last_name      = "User"
  enabled        = true

  initial_password {
    value     = random_password.local_test_user.result
    temporary = false
  }
}

resource "keycloak_user_roles" "local_test" {
  realm_id = keycloak_realm.realm["local"].id
  user_id  = keycloak_user.local_test.id
  role_ids = [keycloak_role.administrator["local"].id]
  # Keeps the default roles of the realm
  exhaustive = false
}
