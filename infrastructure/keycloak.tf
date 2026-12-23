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

  # Agents on the user's computer listen on any port and path. No web callbacks: Keycloak remembers consent per client,
  # so a consent given to a local agent would also cover them.
  agent_redirect_uris = [
    "http://localhost/*",
    "http://127.0.0.1/*",
  ]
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
  consent_screen_text    = "Read and change everything in Lorewyrm that you can read and change yourself"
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

# Brings the role into the tokens of clients without full scope (all CIMD clients). Not part of lorewyrm-api:
# Keycloak drops a scope with role mappings for every user without the role, and the audience with it.
resource "keycloak_openid_client_scope" "administrator" {
  for_each = local.realms

  realm_id                  = keycloak_realm.realm[each.key].id
  name                      = "lorewyrm-administrator"
  description               = "Carries the realm role administrator, for users who have it"
  include_in_token_scope    = false
  display_on_consent_screen = false
}

resource "keycloak_generic_role_mapper" "administrator" {
  for_each = local.realms

  realm_id        = keycloak_realm.realm[each.key].id
  client_scope_id = keycloak_openid_client_scope.administrator[each.key].id
  role_id         = keycloak_role.administrator[each.key].id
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

# Agents outside the Studio that cannot identify themselves with a metadata document (keycloak-cimd.tf): the user
# enters this client ID. Any program can use it, so the consent page has to stay.
resource "keycloak_openid_client" "mcp" {
  for_each = local.realms

  realm_id    = keycloak_realm.realm[each.key].id
  client_id   = "lorewyrm-mcp"
  name        = "Lorewyrm for agents"
  enabled     = true
  access_type = "PUBLIC"

  standard_flow_enabled        = true
  direct_access_grants_enabled = false
  implicit_flow_enabled        = false
  pkce_code_challenge_method   = "S256"
  consent_required             = true
  display_on_consent_screen    = true

  valid_redirect_uris = local.agent_redirect_uris
}

resource "keycloak_client_scope_assignments" "clients" {
  for_each = {
    for pair in setproduct(keys(local.realms), ["web", "studio", "mcp"]) : "${pair[0]}-${pair[1]}" => {
      realm = pair[0]
      client = {
        web    = keycloak_openid_client.web[pair[0]].id
        studio = keycloak_openid_client.studio[pair[0]].id
        mcp    = keycloak_openid_client.mcp[pair[0]].id
      }[pair[1]]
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

# May upload packages and nothing else of what an administrator may do
resource "keycloak_role" "package_publisher" {
  for_each = local.realms

  realm_id    = keycloak_realm.realm[each.key].id
  name        = "package-publisher"
  description = "Uploads packages to the DM Tool"
}

resource "random_password" "publisher_client_secret" {
  for_each = local.realms

  length  = 48
  special = false
}

# CI of the plugin and pack repositories: signs in with client credentials, without a user
resource "keycloak_openid_client" "publisher" {
  for_each = local.realms

  realm_id      = keycloak_realm.realm[each.key].id
  client_id     = "lorewyrm-publisher"
  name          = "Lorewyrm package publisher"
  enabled       = true
  access_type   = "CONFIDENTIAL"
  client_secret = random_password.publisher_client_secret[each.key].result

  service_accounts_enabled     = true
  standard_flow_enabled        = false
  direct_access_grants_enabled = false
  implicit_flow_enabled        = false
  full_scope_allowed           = false
}

resource "keycloak_openid_client_service_account_realm_role" "publisher" {
  for_each = local.realms

  realm_id                = keycloak_realm.realm[each.key].id
  service_account_user_id = keycloak_openid_client.publisher[each.key].service_account_user_id
  role                    = keycloak_role.package_publisher[each.key].name
}

# Without full scope the token carries only roles mapped to the client
resource "keycloak_generic_role_mapper" "publisher" {
  for_each = local.realms

  realm_id  = keycloak_realm.realm[each.key].id
  client_id = keycloak_openid_client.publisher[each.key].id
  role_id   = keycloak_role.package_publisher[each.key].id
}

resource "keycloak_client_scope_assignments" "publisher" {
  for_each = local.realms

  realm_id  = keycloak_realm.realm[each.key].id
  client_id = keycloak_openid_client.publisher[each.key].id

  default_scopes = [
    "basic",
    "profile",
    "roles",
    keycloak_openid_client_scope.api[each.key].name,
  ]
  optional_scopes = []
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
