# Deployment

The server and the web app run on one Kubernetes cluster. Terraform provides the infrastructure, Aspire generates the workloads. The Studio is
released separately, see [05-studio-release.md](05-studio-release.md).

```mermaid
flowchart LR
    User((Browser, Studio, agents)) --> Tunnel[Cloudflare tunnel]
    subgraph Cluster["k3s on Hetzner"]
        Ingress[Traefik] --> API["server<br/>with the web app"]
        Ingress --> KC[Keycloak]
        KC --> PG[(PostgreSQL)]
    end
    Tunnel --> Ingress
    API --> Mongo[("MongoDB<br/>in the cluster")]
    API -- SMTP --> Mail[Mailtrap]
    KC -- SMTP --> Mail
```

## Who provides what

| What | With | Where |
|---|---|---|
| Cluster, Keycloak, PostgreSQL, MongoDB and its backup, DNS, tunnel, pull secret for the images | Terraform | repository `infrastructure-as-code` |
| Keycloak realms and clients | Terraform | [`infrastructure/`](../infrastructure/README.md) |
| Deployment, service and ingress of the server | Aspire, as a Helm chart | `src/DmTool.AppHost` |

## Environments

| | Production | Local (`aspire run`) |
|---|---|---|
| Address | `https://lorewyrm.lehmamic.ch` | `http://localhost:5173` |
| Web app | static files in the server image | Vite dev server, forwards API calls to the server |
| Database | MongoDB in the cluster | MongoDB container |
| Keycloak realm on `auth.lehmamic.ch` | `lorewyrm` | `lorewyrm-local` |
| Mail | Mailtrap | Mailpit |

## Deploy

The workflow `deploy.yml` runs on every push to `main` that changes `src/`. It runs `aspire deploy` into the namespace `lorewyrm` and waits for the new
pod. Secrets come from the Terraform outputs and the GitHub environment.

- The server image holds no rule plugin. Plugins and content packs are [uploaded](03-content-packs.md#4-upload) to the running server and stay in the
  database, so a deploy does not change them. A new environment starts without a rule system until an administrator uploads one.
- The new pod migrates the data. It gets traffic only when `/health` answers, until then the old pod keeps serving.
- The workflow fails when the new pod is not ready after 15 minutes. The old pod then keeps running.
- Two versions of the server share the database during a rollout. The rules for that are in
  [02-architecture.md](02-architecture.md#no-breaking-changes).
- The keys that protect the session cookies are in MongoDB, so people stay signed in after a deploy.
- TLS ends at Cloudflare. The server takes the public scheme of a request from the `X-Forwarded-*` headers.

## Turn off the service worker

The web app has a service worker that keeps the app files in the browser. It never answers the server's routes. When it does harm:

1. Set `isServiceWorkerOn` to `false` in `src/web/service-worker/switch.ts` and merge.
2. The deploy serves an `sw.js` that removes its caches and itself.

Never delete `sw.js`: with a 404 a browser keeps the old worker running. A browser looks for the new worker at its next page load, and
an open page also every hour. An open page then goes on without the cache, so a part that it had not loaded yet can fail until it is loaded again.
To turn it on again, set the value to `true`.

## Limits

- MongoDB runs with one member. It is backed up every night, so a loss of its volume costs at most one day.
- The server runs with one replica.
