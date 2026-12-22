# Client ID Metadata Documents (CIMD): an agent identifies itself with the URL of a document, and Keycloak creates the
# client at the first sign-in. Needs a Keycloak that runs with the feature "cimd" (repo infrastructure-as-code).
locals {
  cimd_client_id_domains = ["claude.ai", "vscode.dev", "chatgpt.com"]

  # Every host in a document has to be listed, also those of logos and redirects
  cimd_trusted_domains = concat(local.cimd_client_id_domains, [
    "code.visualstudio.com",
    "persistent.oaistatic.com",
    "localhost",
    "127.0.0.1",
  ])
}

# CIMD clients get the default scopes of the realm. The list is complete: what is missing here is removed.
resource "keycloak_client_scope_assignments" "realm" {
  for_each = local.realms

  realm_id = keycloak_realm.realm[each.key].id

  default_scopes = [
    "role_list",
    "saml_organization",
    "AuthnContextClassRef",
    "basic",
    "profile",
    "email",
    "roles",
    "web-origins",
    "acr",
    keycloak_openid_client_scope.api[each.key].name,
    keycloak_openid_client_scope.administrator[each.key].name,
  ]
  optional_scopes = [
    "offline_access",
    "address",
    "phone",
    "microprofile-jwt",
    "organization",
  ]
}

# Without the import, Terraform removes unlisted scopes and does not show it in the plan
import {
  for_each = local.realms
  to       = keycloak_client_scope_assignments.realm[each.key]
  id       = "realm/${each.value.realm}"
}

resource "keycloak_realm_client_policy_profile" "cimd" {
  for_each = local.realms

  realm_id    = keycloak_realm.realm[each.key].id
  name        = "client-id-metadata-documents"
  description = "Loads clients from the metadata documents of trusted agents"

  executor {
    name = "client-id-metadata-document"
    configuration = {
      "cimd-allow-http-scheme"       = "false"
      "cimd-allow-permitted-domains" = jsonencode(local.cimd_trusted_domains)
      "cimd-restrict-same-domain"    = "false"

      # Agents are public clients, although some documents list a grant for confidential ones
      "only-allow-confidential-client"                           = "false"
      "accept-public-client-with-confidential-client-only-grant" = "true"
    }
  }
}

resource "keycloak_realm_client_policy_profile_policy" "cimd" {
  for_each = local.realms

  realm_id    = keycloak_realm.realm[each.key].id
  name        = "client-id-metadata-documents"
  description = "Client IDs that are a URL of a trusted agent"
  enabled     = true
  profiles    = [keycloak_realm_client_policy_profile.cimd[each.key].name]

  condition {
    name = "client-id-uri"
    configuration = {
      "client-id-uri-scheme"                  = jsonencode(["https"])
      "client-id-uri-allow-permitted-domains" = jsonencode(local.cimd_client_id_domains)
    }
  }

  # A client keeps the default scopes it was created with, so no agent may sign in before they are complete
  depends_on = [
    keycloak_client_scope_assignments.realm,
    keycloak_generic_role_mapper.administrator,
    keycloak_realm_client_policy_profile_policy.cimd_pkce,
  ]
}

# The policy above covers only the start of a sign-in, so PKCE needs its own. It finds the CIMD clients by a scope that
# web app, Studio and lorewyrm-mcp do not have: those enforce PKCE themselves.
resource "keycloak_realm_client_policy_profile" "pkce" {
  for_each = local.realms

  realm_id    = keycloak_realm.realm[each.key].id
  name        = "pkce"
  description = "Requires PKCE with S256"

  executor {
    name = "pkce-enforcer"
    configuration = {
      "auto-configure" = "false"
    }
  }
}

resource "keycloak_realm_client_policy_profile_policy" "cimd_pkce" {
  for_each = local.realms

  realm_id    = keycloak_realm.realm[each.key].id
  name        = "client-id-metadata-documents-pkce"
  description = "Clients created from a metadata document"
  enabled     = true
  profiles    = [keycloak_realm_client_policy_profile.pkce[each.key].name]

  condition {
    name = "client-scopes"
    configuration = {
      "scopes" = jsonencode([keycloak_openid_client_scope.administrator[each.key].name])
      "type"   = "Default"
    }
  }
}
