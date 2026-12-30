# Infrastructure

Terraform for what belongs to Lorewyrm alone:

- **Keycloak:** the realms `lorewyrm` (production) and `lorewyrm-local` (local development) with their clients, their mail server (Mailtrap)
  and the local test user.
- **MongoDB Atlas:** the former database of the server, a free M0 cluster. Nothing uses it any more, it is kept for a while as the way back.
  The server uses the MongoDB in the cluster. Its connection string comes from the state of the workspace `platform`
  (repo `infrastructure-as-code`).

The state is in the HCP Terraform workspace `lorewyrm` (organization `lehmamic`, execution mode **local**). The cluster,
Keycloak itself, DNS and the tunnel route `lorewyrm.lehmamic.ch` live in the repo `infrastructure-as-code`.

## Access

Like the platform job in `infrastructure-as-code`: tunnel to the Kubernetes API, then a port-forward to Keycloak,
because the public `/admin` path is behind Cloudflare Access.

```bash
cloudflared access tcp --hostname k3s-api.lehmamic.ch --url 127.0.0.1:16443 &
kubectl --context hetzner -n keycloak port-forward svc/keycloak-keycloakx-http 18080:80 &
export TF_VAR_keycloak_terraform_client_secret="..."
export TF_VAR_atlas_org_id="..."
export TF_VAR_mailtrap_api_token="..." TF_VAR_mail_from="..."
export MONGODB_ATLAS_CLIENT_ID="..." MONGODB_ATLAS_CLIENT_SECRET="..."
terraform init && terraform plan
```

## One-time setup

1. Keycloak admin console, master realm: create the client `terraform` with *Client authentication* and *Service
   accounts roles* on and assign the realm role `admin` to its service account.
   Under *Client scopes* add `kc-admin-api` as **Default**: since 26.8.2 Keycloak answers the Admin API with 401 without it,
   and an optional scope is not enough.
2. MongoDB Atlas: a service account of the organization with the role *Organization Project Creator*.
3. HCP Terraform: create the workspace `lorewyrm` with execution mode *local*.
4. Mailtrap Sending: verify the sending domain and create an API token with access to it.
5. GitHub secrets of this repo, and the variables `ATLAS_ORG_ID` (Atlas organization id) and `MAIL_FROM` (sender
   address on the domain verified in Mailtrap):

| Secret | Value |
|---|---|
| `TF_API_TOKEN` | HCP Terraform API token |
| `KUBECONFIG_HETZNER` | `~/.kube/hetzner.yaml` (context `hetzner`, server `127.0.0.1:16443`) |
| `CLOUDFLARE_ACCESS_CLIENT_ID` | `terraform output -raw dm_tool_ci_service_token_id` in `infrastructure-as-code/infrastructure` |
| `CLOUDFLARE_ACCESS_CLIENT_SECRET` | `terraform output -raw dm_tool_ci_service_token_secret` in `infrastructure-as-code/infrastructure` |
| `KEYCLOAK_TERRAFORM_CLIENT_SECRET` | secret of the client `terraform` |
| `MONGODB_ATLAS_CLIENT_ID` | client id of the Atlas service account |
| `MONGODB_ATLAS_CLIENT_SECRET` | client secret of the Atlas service account |
| `MAILTRAP_API_TOKEN` | Mailtrap Sending API token (SMTP password, user `api`) |

## Mail

Both realms send their mails (confirm the email, reset the password) through Mailtrap Sending (`mail.tf`). Users with an
unconfirmed email must confirm it at the next sign-in. If mails do not arrive, set `verify_email = false` in
`keycloak.tf` until delivery works, otherwise these users cannot sign in.

The server uses the same token and sender. `deploy.yml` builds its connection string `ConnectionStrings__mail` from
`MAILTRAP_API_TOKEN` and `MAIL_FROM`, with and without Terraform.

## Administrators

Terraform creates the realm role `administrator` in both realms and assigns it to the local test user. In production
assign it by hand, so that no user is named in this repository: Keycloak admin console, realm `lorewyrm`, *Users →
(user) → Role mapping → Assign role → administrator*. It applies from the next sign-in.
Without the role the app shows no **Administration** area, and nobody can assign books.

## Package publisher

CI of the repositories `lorewyrm.plugins.dnd2024` and `lorewyrm.packs.dnd2024` uploads packages without a user. It signs in with
the confidential client `lorewyrm-publisher` (client credentials), whose service account has the realm role `package-publisher`.
The role allows only the upload. Whoever holds the secret can also do what an ordinary user can, such as create worlds, but
cannot reach the data of others or the administration. Terraform creates client, role and secret in both realms.

The client secret of production is the **repository** secret `LOREWYRM_PUBLISHER_SECRET` in both repositories (*Settings → Secrets
and variables → Actions → Repository secrets*), not a secret of a GitHub environment. Once `terraform.yml` is green on `main`, copy it
from this folder, without showing it:

```bash
for repo in plugins packs; do
  terraform output -json publisher_client_secrets | jq -rj .prd |
    gh secret set LOREWYRM_PUBLISHER_SECRET --repo lehmamic/lorewyrm.$repo.dnd2024
done
```

`gh secret list --repo lehmamic/lorewyrm.plugins.dnd2024` shows the name and the date, never the value. Do not print the output or
write it to a file.

`@lorewyrm/cli` reads the secret from the environment variable `LOREWYRM_PUBLISHER_SECRET` and then signs in as this client, without a
browser. See [`src/packages/cli/README.md`](../src/packages/cli/README.md#sign-in).

To replace the secret, run `terraform apply -replace='random_password.publisher_client_secret["prd"]'` and copy it again. The
old one stops working at once.

## Agents

Agents outside the Studio sign in with the client `lorewyrm-mcp` or with a Client ID Metadata Document (`keycloak-cimd.tf`).
Trusting another vendor, and what users see: [`docs/06-connect-agents.md`](../docs/06-connect-agents.md).

- The client policies need the experimental Keycloak feature `cimd`, set in `infrastructure-as-code` (`platform/keycloak.tf`)
  together with the pinned image tag. After a Keycloak upgrade, sign in once with a metadata document.
- `keycloak_client_scope_assignments.realm` lists **all** default scopes of the realm. After a Keycloak upgrade that adds one,
  the plan wants to remove it: add it to the list instead.
- On an empty Keycloak the `import` block fails, because the realms do not exist yet: apply
  `-target=keycloak_realm.realm` first.

## Outputs

- `terraform output issuers`
- `terraform output -json web_client_secrets`: `local` for `dotnet user-secrets set "Parameters:web-client-secret"` (see `docs/08-development.md`), `prd`
  for the deployment
- `terraform output -json publisher_client_secrets`: same keys, `prd` for CI of the plugin and pack repositories (see
  [Package publisher](#package-publisher))
- `terraform output -raw local_test_user_password`: user `test@lorewyrm.local` in `lorewyrm-local`
- `terraform output -raw mongodb_connection_string`: the deploy parameter `dmtool`

## Terraform off in CI

While HCP Terraform is unavailable, set the repository variable `TERRAFORM_ENABLED` to `false`
(*Settings → Secrets and variables → Actions → Variables*). Then:

- `terraform.yml` skips the job `keycloak` (fmt, init, validate, plan, apply). A skipped job counts as passing, so it
  blocks no pull request or merge. Changes to `infrastructure/` merged in this time are not applied.
- `deploy.yml` does not install or call Terraform and reads the parameters of Terraform from secrets of the environment
  `production` instead:

| Secret | Replaces | Where to get the value |
|---|---|---|
| `DEPLOY_WEB_CLIENT_SECRET` | `terraform output -json web_client_secrets`, key `prd` | Keycloak admin console, realm `lorewyrm`, client `lorewyrm-web`, tab *Credentials*; or the Kubernetes secret `aspire deploy` created in namespace `lorewyrm` |
| `DEPLOY_MONGODB_CONNECTION_STRING` | `terraform output -raw mongodb_connection_string` | key `ConnectionStrings__dmtool` of the Kubernetes secret `aspire deploy` created in namespace `lorewyrm`: `kubectl -n lorewyrm get secrets -o json \| jq -r '.items[].data["ConnectionStrings__dmtool"] // empty' \| base64 -d` |

A missing secret fails the deploy with an error that names it.

To turn Terraform back on, delete the variable `TERRAFORM_ENABLED` (any value other than `false` works too), delete
the two `DEPLOY_*` secrets, run the Terraform workflow by hand and check that `terraform plan` shows no drift.
