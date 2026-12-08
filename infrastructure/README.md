# Infrastructure

Terraform for what belongs to the DM Tool alone: the Keycloak realms `lorewyrm` (production) and `lorewyrm-local`
(local development), their clients and the local test user. HCP Terraform workspace `lorewyrm` (organization
`lehmamic`, execution mode **local**). The cluster, Keycloak itself, DNS and the tunnel route `lorewyrm.lehmamic.ch`
live in the repo `infrastructure-as-code`.

## Access

Like the platform job in `infrastructure-as-code`: tunnel to the Kubernetes API, then a port-forward to Keycloak,
because the public `/admin` path is behind Cloudflare Access.

```bash
cloudflared access tcp --hostname k3s-api.lehmamic.ch --url 127.0.0.1:16443 &
kubectl --context hetzner -n keycloak port-forward svc/keycloak-keycloakx-http 18080:80 &
export TF_VAR_keycloak_terraform_client_secret="..."
terraform init && terraform plan
```

## One-time setup

1. Keycloak admin console, master realm: create the client `terraform` with *Client authentication* and *Service
   accounts roles* on and assign the realm role `admin` to its service account.
2. HCP Terraform: create the workspace `lorewyrm` with execution mode *local*.
3. GitHub secrets of this repo:

| Secret | Value |
|---|---|
| `TF_API_TOKEN` | HCP Terraform API token |
| `KUBECONFIG_HETZNER` | `~/.kube/hetzner.yaml` (context `hetzner`, server `127.0.0.1:16443`) |
| `CLOUDFLARE_ACCESS_CLIENT_ID` | `terraform output -raw dm_tool_ci_service_token_id` in `infrastructure-as-code/infrastructure` |
| `CLOUDFLARE_ACCESS_CLIENT_SECRET` | `terraform output -raw dm_tool_ci_service_token_secret` in `infrastructure-as-code/infrastructure` |
| `KEYCLOAK_TERRAFORM_CLIENT_SECRET` | secret of the client `terraform` |

## Outputs

- `terraform output issuers`
- `terraform output -json web_client_secrets`: `local` for `dotnet user-secrets set "Parameters:web-client-secret"` (see `AGENTS.md`), `prd`
  for the deployment
- `terraform output -raw local_test_user_password`: user `test` in `lorewyrm-local`
