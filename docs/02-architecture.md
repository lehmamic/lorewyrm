# Architecture

This document describes the structure of the system: its parts, their boundaries and the rules that hold across features. How a single feature
works is in the code. Why the structure is like this is in the [decision log](14-decision-log/index.md), how it runs in production
in [07-deployment.md](07-deployment.md).

## Overview

| Container | Technology | Purpose |
|---|---|---|
| Web app | React, Vite (`src/web`) | All features in the browser |
| Studio | Electron, React (`src/studio`), macOS and Windows | The same features plus local agents |
| Server | ASP.NET Core, Hot Chocolate (`src/DmTool.Server`) | GraphQL, MCP, sign-in of the web app, delivery of the web app |
| Database | MongoDB | Aggregates as documents, images in GridFS |
| Identity provider | Keycloak | Sign-in, registration, tokens |
| App host | .NET Aspire (`src/DmTool.AppHost`) | Local orchestration, generation of the Helm chart |

```mermaid
flowchart LR
    Web[Web app]
    subgraph Desktop
        Studio[Studio]
        Agent["Agent CLI<br/>Claude Code, Codex, Antigravity"]
    end
    OwnAgent["Any other agent"]
    API["Server<br/>/graphql · /mcp · /bff"]
    Mongo[(MongoDB)]
    KC[Keycloak]

    Web -- "GraphQL, cookie" --> API
    Studio -- "GraphQL, bearer" --> API
    Studio -- starts --> Agent
    Agent -- "MCP, secret per session" --> Studio
    Studio -- "MCP, bearer" --> API
    OwnAgent -- "MCP, bearer" --> API
    API --> Mongo
    API -- OIDC --> KC
    Studio -- "OIDC, PKCE" --> KC
    OwnAgent -- "OAuth, PKCE" --> KC
```

## Frontend

The web app and the Studio have the same features. Pages and domain components live in `@lorewyrm/shared`, and both apps are thin shells that
add routing, sign-in and, in the Studio, the agents.

```mermaid
flowchart TD
    Web[web] --> Shared["@lorewyrm/shared"]
    Studio[studio] --> Shared
    Preview["@lorewyrm/plugin-preview"] --> Shared
    Preview --> Worker
    Shared --> DS["@lorewyrm/design-system"]
    Web --> Worker["@lorewyrm/plugin-host-worker"]
    Studio --> Worker
    Worker --> Shared
    Worker --> Api["@lorewyrm/plugin-api"]
    Shared --> Api
    Cli["@lorewyrm/cli"] --> Api
    Cli --> SignIn["@lorewyrm/browser-sign-in"]
    Cli --> Headings["@lorewyrm/markdown-headings"]
    Shared --> Headings
    Cli -. ships the built page .-> Preview
    Studio --> SignIn
```

`npm run deps` enforces these dependencies in CI. The most important rules:

- The design system knows no domain and no Relay.
- `@lorewyrm/shared` knows neither Electron nor the worker. Only the two apps and the preview of the CLI choose the adapters.
- Nothing imports a rule plugin. The apps and the server load built bundles only.

The frontend has no layers around Relay: components declare their data as fragments and use Relay directly. Only what differs between the
two apps is a port with an adapter per app:

| Port | Web app | Studio |
|---|---|---|
| `FetchGraphQL` | session cookie | IPC to `main`, which holds the token |
| `Platform` (storage, files, notifications, links) | browser APIs | browser APIs and IPC to `main` |
| `PluginHost` (runs rule plugins) | web worker | the same web worker |

`AppCommands` points the other way: pages register their actions as commands, and the command bar and the agents of the Studio run them
([ADR-025](14-decision-log/adr-025-steering-the-app-through-its-commands.md)).

The web app can be installed. Its service worker answers only its own pages and files from the cache, never a route of the server, so data
always comes from the network. The Studio has none.

In the Studio only the `main` process has access to tokens, files, processes and the network of agents. The renderer reaches it through a
typed API in `preload`.

## Backend

Clean Architecture. Dependencies point inwards, and architecture tests enforce it.

```mermaid
flowchart LR
    Server["DmTool.Server<br/>GraphQL, MCP, BFF"] --> Infra["DmTool.Infrastructure<br/>MongoDB, Jint, mail"]
    Infra --> App["DmTool.Application<br/>use cases, ports"]
    App --> Domain["DmTool.Domain<br/>aggregates, rules"]
```

- **Domain** holds the aggregates and decides roles, permissions and rules that need no other data.
- **Application** has one command or query with one handler per use case. It checks permissions and returns response records, never entities.
- **Infrastructure** implements the ports.
- **Server** only translates. GraphQL resolvers and MCP tools send the same messages, so both have the same behavior and rights.

### Domain model

| Aggregate | Belongs to | Holds |
|---|---|---|
| `World` | an owner | members, invitations |
| `Campaign` | a world | members, invitations, rule system, rhythm |
| `Article` | a world or a campaign | wiki pages, NPCs, plots and scenes with their transitions |
| `Session` | a campaign | date poll, preparation, path, notes and fights |
| `SessionLog` | a session and its author | the log entry of one person |
| `Encounter`, `Statblock` | a campaign | opponents and their values |
| `Character` | a user | state, play values and the assignment to a campaign |
| `CharacterSecret` | a character and its author | what the player keeps from everybody, and its release for a campaign |
| `CompendiumEntry` | a rule system | one layer per content pack |
| `BookLicense`, `BookUnlock` | a user, a campaign | who may read a book, and where it is open |

Aggregates refer to each other by id. What many people change at the same time is an aggregate of its own, so that their saves do not collide.

### Persistence

- An aggregate is one document with its current state. There is no event sourcing.
- There are no transactions. A use case that writes several documents orders the writes so that a failure in between does no harm, or
  compensates.
- Worlds, campaigns, characters and their content carry a version. A save based on an older version is refused or repeated on the new one.
- Deleting them is soft and can be undone.
- Every server keeps the rules content (compendium entries, content packs, replacements, rule plugins) in memory. A write through the
  repositories announces a new version of it, which other servers see after about a second. A write past them shows only after ten minutes.
- Several server instances can run at the same time. Background work such as the mail outbox claims each item with a lease.

## Rule systems and compendium

The app knows no rule system. A rule system is a plugin of declarative data and one JavaScript bundle, and the content of books comes from
content packs ([ADR-005](14-decision-log/adr-005-generic-rule-systems-as-plugins.md),
[ADR-006](14-decision-log/adr-006-compendium-and-content-packs.md)).

```mermaid
flowchart LR
    Plugin["Rule plugin<br/>manifest, data, system.js"] -- "upload or server start" --> Server
    Pack["Content pack<br/>entries, book text, images"] -- "upload or server start" --> Server
    Server --> Plugins[(Plugins)]
    Server --> Entries[(Compendium)]
    Plugins --> Jint["Jint<br/>server"]
    Plugins --> Worker["Web worker<br/>web app, Studio"]
```

- **Contract.** The JSON Schema in `@lorewyrm/plugin-api` is the only source. The TypeScript types are generated from it, and the server
  validates with the same file.
- **Same result everywhere.** The client calculates for instant feedback, the server for everything it stores or returns. The golden cases of a plugin run
  in both hosts.
- **Delivery.** The server image holds no plugin. Each rule system has a repository of its own and is uploaded to the running server
  ([ADR-039](14-decision-log/adr-039-plugins-and-content-packs-outside-the-app.md)). A local or test server installs the releases that
  `npm run plugins:fetch` puts into the folder `RulePlugins:BundlePath`.
- **Sandbox.** A plugin reaches no network, no time and no app code. It can only ask the host for a compendium entry by id.
- **UI.** Sheet, workflows, theme and entry views are data that generic components render
  ([ADR-011](14-decision-log/adr-011-declarative-plugin-ui.md)).
- **Versions.** A campaign pins the major of its plugin. Clients send the API versions they support, and the server chooses the plugin version for them
  ([ADR-041](14-decision-log/adr-041-separate-versions-of-app-api-plugins-and-packs.md)). The plugin migrates the characters and stat
  blocks of older versions ([ADR-042](14-decision-log/adr-042-migration-and-cleanup-of-plugin-data.md)).
- **Compendium.** Each pack owns one layer of an entry, and every request sees the best layer among its open sources
  ([ADR-040](14-decision-log/adr-040-compendium-entries-with-layers.md)). What the layer of a book lacks comes from the SRD of the plugin
  ([ADR-051](14-decision-log/adr-051-books-completed-from-the-srd.md)).

## Authentication and authorization

Keycloak signs people in. Production uses the realm `lorewyrm`, local development the realm `lorewyrm-local` on the same Keycloak.

- **Web app.** The server is its backend for frontend: it signs in with Keycloak and keeps the session in an encrypted `HttpOnly` cookie. The token
  never reaches the browser. The server delivers the web app from the same origin, so there is no CORS, and it requires a custom header
  against CSRF.
- **Studio.** Authorization code flow with PKCE through the system browser. `main` stores the tokens encrypted.
- **Agents.** An agent in the Studio reaches `/mcp` through a proxy in `main` and never sees the token
  ([ADR-024](14-decision-log/adr-024-local-agents-in-the-studio.md)). Other agents sign in themselves
  ([ADR-034](14-decision-log/adr-034-agents-outside-the-studio.md)). An agent may do exactly what its user may do.
- **CI.** A client with its own role may upload plugins and content packs and has no access to administration or the data of others.

Keycloak knows who somebody is, the domain decides what they may do. Roles belong to a world or a campaign. Three places in the
application layer decide for all entry points:

- `IAuthorizationPolicy` checks every use case and is the only way for a secret of the game master into a response
  ([ADR-003](14-decision-log/adr-003-authorization-in-the-application-layer.md)).
- `ArticleVisibility` shows players and world readers only published articles.
- `ICompendiumSourceAccess` decides which books are open for a request
  ([ADR-008](14-decision-log/adr-008-book-licenses-per-user-and-campaign.md)).

## No breaking changes

During a rollout two versions of the server use the same database, and an installed Studio is older than the server. Every change has to
tolerate both.

**Data: expand and contract**

1. *Expand:* add the new shape. The code reads both shapes and writes the new one.
2. *Migrate:* an idempotent `ICollectionMigration` rewrites existing documents. All of them run at every start of the server, because an
   old pod can still write the old shape during a rollout. One that must not repeat, because it would overwrite what a person changed since,
   records in `finishedMigrations` that it ran.
3. *Contract:* remove the old shape in a later release, when no pod and no document needs it.

**API (GraphQL and MCP): additive only**

- Fields, arguments, types and tools are only added. New arguments are optional, and clients tolerate unknown enum values.
- What should go away is marked as deprecated first. It is removed when it had no usage for two weeks, also not from an old Studio.

**Keycloak:** clients, roles and scopes are only added. They are removed when no release uses them.

## Not built yet

- The book packs still have to move into repositories of their own
  ([ADR-039](14-decision-log/adr-039-plugins-and-content-packs-outside-the-app.md)).
- The usage of deprecated fields is not measured, CI does not check the schema for breaking changes, and the server cannot require a minimum version
  of the Studio.
