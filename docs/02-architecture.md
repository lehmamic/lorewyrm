# Architecture

The template is the repo `world-builder` (`~/Data/Repositories/world-builder`). Unless stated otherwise, its
rules from `AGENTS.md` and `docs/07-software-architecture`, `docs/08-code` and `docs/14-decision-log` apply.

## Overview

| Container | Technology | Purpose |
|---|---|---|
| Web app | React + Vite (`src/web`) | All features of the tool in the browser |
| Agent app ("Studio") | Electron + React + Vite (`src/studio`), macOS and Windows | The same features, plus a local agent |
| API | ASP.NET Core + Hot Chocolate (`src/DmTool.Server`) | GraphQL `/graphql`, MCP `/mcp`, BFF for the web app |
| Database | MongoDB | Aggregates as documents |
| Identity Provider | Keycloak | Login, registration, tokens |
| App Host | .NET Aspire (`src/DmTool.AppHost`) | Local orchestration, telemetry, publish |

The web app and Studio have the same purpose and the same feature set. Studio only adds agent support.
That is why pages and domain components live in `@lorewyrm/shared`, and the two apps are thin shells around
them (routing, login, and in Studio the agent).

```mermaid
flowchart LR
    subgraph Browser
        Web[Web app]
    end
    subgraph Desktop["Desktop (macOS, Windows)"]
        Studio[Studio]
        Agent["Agent CLI<br/>Claude Code, Codex, Antigravity"]
    end
    OwnAgent["Any other agent<br/>terminal, editor, web"]
    API["API<br/>/graphql · /mcp · /bff"]
    Mongo[(MongoDB)]
    KC[Keycloak]
    KCDB[(PostgreSQL<br/>Keycloak only)]

    Web -- "GraphQL, Cookie" --> API
    Studio -- "GraphQL, Bearer" --> API
    Studio -- starts --> Agent
    Agent -- "MCP, secret per session" --> Studio
    Studio -- "MCP, Bearer" --> API
    OwnAgent -- "MCP, Bearer" --> API
    API --> Mongo
    API -- "OIDC (BFF), JWKS" --> KC
    Studio -- "OIDC + PKCE" --> KC
    OwnAgent -- "OAuth + PKCE" --> KC
    KC --> KCDB
```

## Repo structure

```
package.json                  npm workspaces: src/web, src/studio, src/packages/*, src/systems/*
src/
  packages/design-system/     tokens, components, theme (no domain logic, no Relay)
  packages/shared/            Relay environment, mutation hook base, i18n, ids, enums, formatting, ports
  packages/plugin-api/        rule plugin API: schema, types, definePlugin, host scripts, /testing
  packages/cli/               @lorewyrm/cli: build, test, check and upload plugins and content packs
  packages/browser-sign-in/   PKCE sign-in through the browser, bundled into the CLI and the Studio
  packages/plugin-host-worker/ web worker adapter of the PluginHost port
  systems/<id>/               own rule system plugins (@lorewyrm/system-<id>), built to dist/ bundles
  web/                        Vite app
  studio/                     Electron app (main, preload, renderer)
  DmTool.Domain/
  DmTool.Application/
  DmTool.Infrastructure/
  DmTool.Server/
  DmTool.AppHost/
  DmTool.*.Tests/             one test project per project
  DmTool.ArchitectureTests/
  DmTool.IntegrationTests/
  DmTool.Testing/             shared Bogus fakers and test helpers
  Directory.Packages.props    central package versions
  DmTool.slnx
```

```mermaid
flowchart TD
    Web[web] --> Shared["@lorewyrm/shared"]
    Studio[studio] --> Shared
    Shared --> DS["@lorewyrm/design-system"]
    Web --> DS
    Studio --> DS
    Web --> Worker["@lorewyrm/plugin-host-worker"]
    Studio --> Worker
    Worker --> Shared
    Worker --> Api["@lorewyrm/plugin-api"]
    Shared --> Api
    Systems["src/systems/*"] --> Api
    Cli["@lorewyrm/cli"] --> Api
    Cli --> SignIn["@lorewyrm/browser-sign-in"]
    Studio --> SignIn
```

`npm run deps` (dependency-cruiser and `tooling/check-workspace-dependencies.ts`) enforces these arrows in CI:
`plugin-api` and plugins import no React, Relay, design system or app code and have no runtime dependencies;
`shared` imports no Electron, no worker adapter and no host scripts; the design system imports no Relay; only the
composition roots import `@lorewyrm/plugin-host-worker`; no package imports or depends on `@lorewyrm/system-*`;
the CLI and `browser-sign-in` import no app code, and only `tooling/` imports the CLI.

## Frontend (web app and Studio)

Same lib stack as `world-builder/src/world-builder/package.json`, without Next.js:

| Topic | Lib | Note on the template |
|---|---|---|
| UI | React 19 | |
| Build | Vite (Studio: `electron-vite`) | replaces Next.js |
| Data | Relay (`react-relay`, `relay-compiler`, `vite-plugin-relay`) | one `schema.graphql`, exported by the server |
| Styling | `next-yak` ≥ 9.1 with `viteYak` (`next-yak/vite`), needs Vite ≥ 7 | plugin before `@vitejs/plugin-react`, theme via `yak.context.ts` |
| Forms | `react-hook-form` | |
| i18n | Lingui (EN/DE, `@lingui/vite-plugin`) | one catalog per feature as in `lingui.config.ts` |
| Markdown editor | CodeMirror 6 (`@codemirror/lang-markdown`) | instead of BlockNote: texts are plain Markdown, autocompletion for references |
| Markdown display | `react-markdown` + `remark-gfm` + custom remark plugin | auto-linking of mentioned entries, popups; no raw HTML, so no DOMPurify |
| Telemetry | OpenTelemetry (Web SDK) | replaces `@vercel/otel` |
| Lint | ESLint, TypeScript | |

Rules from the template that we adopt:

- Data only via Relay. Fragments live with the component that renders them.
- Every mutation in a `use<Name>Mutation` hook with `{ execute, isProcessing }`.
- Styled components in `<name>.styled.tsx`, no inline styling.
- String enums following the pattern from `AGENTS.md` (`StatusTone`).
- Reusable components belong in the design system.

Dropped because they are Next-specific: `createPage`/`createLayout`, Server Components, `server-only`.
Routing: TanStack Router or React Router, pages preload their query with `useQueryLoader`.

### `@lorewyrm/design-system`

Origin: the tokens and look of `prototype/web/styles.css`, made consistent, with the token structure of
`world-builder/src/world-builder/app/tokens/*.css` (primitives, semantic colors per theme, typography, spacing,
elevation, motion, focus, fonts). Components follow shadcn/ui: compound components on Radix primitives
(`radix-ui`), `cmdk` for command menus and comboboxes, `lucide-react` icons, styled with `next-yak`. Plus
`ThemeProvider` (dark, light, system) and `ThemeToggle`. Dark mode first. No Relay fragments, no texts except via
props. Tested with Vitest, Testing Library and axe; a showcase app (`npm run showcase`) shows every token and
component. Details: `src/packages/design-system/README.md`.

### `@lorewyrm/shared`

Relay environment factory (web: `/graphql` with cookie, Studio: Bearer), base for mutation hooks,
Lingui setup, `ids.ts`, `schema-enums.ts`, `format-date.ts` (js-joda values as English or German text, see
[ADR-002](14-decision-log/adr-002-js-joda-for-dates-and-times.md)). Plus all pages and domain components (e.g. campaign, session,
stat block, spell card) including fragments, because both apps need them in the same way. For this, Relay runs as a multi-project configuration in the root.

### Ports and adapters at the edges

The frontend has no layers around Relay; pages and domain components use Relay directly. Only what differs between
the hosts is a port in `@lorewyrm/shared` with an adapter per app, passed to `AppRoot` by the composition root
(`src/web/src/app.tsx`, `src/studio/src/renderer/src/app.tsx`):

| Port | Web adapter | Studio adapter |
|---|---|---|
| `PluginHost` (`usePluginHost`): load a plugin bundle, `deriveStats`, `resolveRoll`, `describeRolls`, `options`, `validateStep` and the other hooks | `createWorkerPluginHost` (`@lorewyrm/plugin-host-worker`) | the same worker adapter |
| `Platform` (`usePlatform`): `storage`, `files` (pick, save), `notifications`, `links` (copy), `studioDownloadUrl` | `localStorage`, file input, download link, `Notification`, clipboard with the page's origin, the URL on a Mac | `localStorage`, file input, save dialog, notification and clipboard in `main` over IPC (only invitation paths, prefixed with the web app's address), no URL |
| Token (no port of its own) | session cookie of the BFF behind `FetchGraphQL` | bearer token held in `main` behind `studio:graphql` |
| `AppCommands` (`useAppCommands`, `useRegisterAppCommands`): the commands of the app with id, title, parameter schema and availability. Search hits are commands with parameters | registered by `@lorewyrm/shared` | the same, plus the `agent.*` commands through `shellExtension`. The App MCP offers them to the agent |

`AppCommands` points the other way than the other ports: the app registers commands, and adapters list and execute them.
The command bar (⌘P) is the first adapter, the App MCP of the Studio is the next. `execute(id, parameters)` checks
availability and parameters, so a caller needs no UI. A page or component with a new action or entity registers a
command; the bar needs no change.

`createAppSteering` in `src/packages/shared/src/app-steering/` is the part every assistant shares: it reports the view, lists and
searches the commands an adapter allows, and runs them. Each command declares its `effect` (`Show`, `Play`, `Change`),
and an adapter decides by it. See [ADR-025](14-decision-log/adr-025-steering-the-app-through-its-commands.md).

Shared code that stores something (locale, notification preferences) goes through `usePlatform().storage`. The design
system keeps its own `ThemeProvider` storage key, because it must not depend on `shared`.

Theme and language are saved per user (`myPreferences`, `updateMyPreferences`, collection `userPreferences`); the local
storage is only their cache for the start. Change them through `useUserPreferences()`, never through `useTheme` or
`useLocale`. The dismissed hint about the Studio lives there too. See [ADR-033](14-decision-log/adr-033-user-preferences.md).

The choice of metric or imperial units is one of these preferences too. Rule texts are converted only for display, in `measures/` of
`shared`. See [ADR-044](14-decision-log/adr-044-measures-are-converted-for-display.md).

### Studio

- Electron `main` finds, installs, updates, logs in and starts the local agent CLIs (Claude Code, Codex, Antigravity for
  Gemini) in `src/studio/src/main/agents/`, one folder with a setup and an adapter per CLI. See
  [ADR-024](14-decision-log/adr-024-local-agents-in-the-studio.md).
- The CLIs reach the data MCP only through a proxy in `main` on `127.0.0.1`: each session has its own secret, the access
  token stays in `main`.
- The same listener serves the App MCP at `/app` (`src/studio/src/main/app-control/`): `current_view`, `list_commands`,
  `search_commands` and `run_command`. `main` only asks the renderer over IPC (`studio:app:request`, `studio:app:answer`), which
  answers through `createAppSteering`. A message to a session (Enter in its terminal) gives it the control; a click or
  key press in the app, or Escape or Ctrl+C in its terminal, ends it.
- `renderer` is a React app with the same stack and the same pages as the web app, extended with the
  agent UI: a panel next to every page (`shellAside`) with terminals and small jobs, and the settings section `agent`.
- `preload` gives the renderer only a narrow, typed IPC API (`contextIsolation` on, no
  `nodeIntegration`).
- `main` looks for updates, downloads and installs them (`src/studio/src/main/updates/`, `electron-updater`), only in the
  packed app for macOS. The header shows a notice, the settings section `updates` the status and the channel. A restart is
  refused while an agent works or an editor has unsaved input. See
  [ADR-028](14-decision-log/adr-028-studio-releases-and-updates.md).
- Runs on macOS and Windows. Build with `electron-builder`; releases for macOS are signed and notarized by the workflow
  `release.yml`, see [05-studio-release.md](05-studio-release.md). Paths, shell calls and processes
  of the agent CLIs are platform-neutral (`node-pty` for the terminals). CI tests only on Linux so far; the
  Windows paths are covered by unit tests with an injected platform.
- Local cache (option, not in the initial scope): Studio persists the Relay store locally (e.g. SQLite),
  so that the campaign and references can be read at the game table even without a network. Writing stays online for now.
  The architecture keeps this open, because all data goes through Relay.

## Backend

Clean Architecture like World Builder (ADR-001), dependencies only point inwards:

```mermaid
flowchart LR
    Server["DmTool.Server<br/>GraphQL, MCP, BFF, DI"] --> Infra["DmTool.Infrastructure<br/>MongoDB adapter"]
    Infra --> App["DmTool.Application<br/>Use cases, ports"]
    App --> Domain["DmTool.Domain<br/>Aggregates, rules"]
```

Adopted from the template:

- **Domain:** aggregates derived from `Entity<TId>`, Vogen ids (ADR-006), static factory, private setters,
  `DomainException`, which only the domain throws (ADR-012 of this repo). Only NodaTime and Vogen (ADR-004).
- **Application:** one `ICommand<T>`/`IQuery<T>` per use case under `<Aggregate>/Commands|Queries/<UseCase>/`,
  Mediator as a source generator (ADR-002). Behaviors `RequestLoggingBehavior` and `UnitOfWorkBehavior`.
  Mapperly to response records, no entities exposed to the outside. Current user only via `ICurrentUser`.
  Failures with a message for the client derive from `UseCaseException`.
- **Infrastructure:** adapters for the ports, registration in `AddInfrastructure()`.
- **Server:** GraphQL following the Relay spec (ADR-014): `…Model`, `…Node`, `…Queries`, `…Mutations`,
  `…DataLoaders`, payloads with `[Error<…>]`, connections with keyset paging. MCP tools on the API that send the same
  messages (ADR-010). `Program.cs` only composes.
  `ClientErrors` translates exceptions for GraphQL and MCP.
- Package versions centrally in `Directory.Packages.props`, one type per file, no comments unless necessary.

### Deviation: MongoDB instead of Marten/PostgreSQL

- No event sourcing: aggregates are stored as their current state. History, if needed, as a snapshot per save.
- Driver `MongoDB.Driver`, Aspire: `Aspire.Hosting.MongoDB` and `Aspire.MongoDB.Driver`.
- Repositories query only via the driver's LINQ API, no raw BSON filter strings (analogous to ADR-015).
- Vogen ids and NodaTime need their own BSON serializers in the infrastructure.
- Unit of work via `IClientSessionHandle` with a transaction. For this, Mongo must run as a replica set, locally
  (Aspire) and in tests (Testcontainers with a replica set).
- Indexes declared centrally per collection (like `DocumentIndexes`), keyset paging with the id as tiebreaker.
- Keycloak cannot run on MongoDB: Keycloak gets its own PostgreSQL (like ADR-012), only for that.
- Images (covers, later maps) live in the GridFS bucket `images` behind `IImageStore`, upload through the GraphQL
  mutation `uploadImage`, delivery through `GET /images/{id}` (ADR-004 of this repo). Images
  of licensed books need `?campaignId=` and are checked on every use (ADR-008).
- Until a unit of work exists, a use case that writes two documents compensates: `CreateCampaign` removes a newly
  created world again when the campaign cannot be stored.

## Rule systems as plugins

Decision and reasons: [ADR-005](14-decision-log/adr-005-generic-rule-systems-as-plugins.md). Decided but not built yet:
[ADR-039](14-decision-log/adr-039-plugins-and-content-packs-outside-the-app.md),
[ADR-041](14-decision-log/adr-041-separate-versions-of-app-api-plugins-and-packs.md) and
[ADR-042](14-decision-log/adr-042-migration-and-cleanup-of-plugin-data.md), see
[Planned: plugins and packs outside the app](#planned-plugins-and-packs-outside-the-app).

```mermaid
flowchart LR
    Pkg["src/systems/&lt;id&gt;<br/>manifest, pack, system.ts, golden"] -- "npm run build:systems<br/>(esbuild, schema check)" --> Bundle["dist/<br/>manifest.json, system.js, pack.json, golden.json"]
    Bundle -- "copied into the server output,<br/>installed at start" --> Registry[("rulePlugins<br/>&lt;systemId&gt;@&lt;version&gt;")]
    Registry --> Jint["IRuleEngine<br/>JintRuleEngine"]
    Registry -- "Campaign.rulePlugin (GraphQL)" --> Client["PluginHost<br/>web worker"]
```

- **Contract.** `@lorewyrm/plugin-api`: the JSON Schema `schema/v1/system-api.schema.json` (single source; TS types
  generated into `src/v1/schema-types.ts`, C# validation embeds the same file), `definePlugin` and the `HostApiV1`
  type. `./host` holds the host scripts (`host/primitives.js`, `host/shim-v1.js`) and `createScriptHost`;
  `./testing` holds the fake host, the golden runner, the contract check and the check that characters of every release
  can still be migrated. Published on npm for plugins outside this repository ([ADR-043](14-decision-log/adr-043-publishing-npm-packages.md)).
- **Tools.** `@lorewyrm/cli` (`lorewyrm`) builds, tests, releases, checks and uploads plugins and content packs, also outside this repository. It
  uses the installed `@lorewyrm/plugin-api`, so an API change needs no release of the CLI. In this repository the npm scripts run its sources
  (`tooling/lorewyrm.ts`, `tooling/build-systems.ts`), and the rules for names in `src/systems` stay in `tooling/`.
- **Server.** Domain `RulePlugins` (`RulePlugin` aggregate, `PluginVersion`, `ApiVersion`, compatibility and update
  policy), Application use cases (install, list, resolve for a campaign, derive stats, resolve a roll, confirm a major
  upgrade) and the port `IRuleEngine`. Infrastructure has only the thin Jint adapter (fresh engine per call, bounded
  LRU of prepared scripts, warm-up at start), the bundle reader and the Mongo repository. The server ships the bundles
  of `src/systems/*` in `rule-plugins/` and installs them at start through the same command an upload will use.
- **Client.** `useCampaignRulePlugin` loads the campaign's plugin bundle from GraphQL into the `PluginHost`. The
  worker keeps the plugin pack as a snapshot; compendium entries come lazily through the `RuleEntrySource` passed with a call, with at most
  eight rounds. `RuleEntriesProvider` holds them per system, campaign and locale
  ([ADR-019](14-decision-log/adr-019-compendium-entries-in-rule-plugins.md)).
- **Versions.** A campaign pins the plugin major; patch and minor apply automatically, a new major needs
  `confirmRuleSystemUpgrade`. A character without a campaign keeps its major until the owner confirms with
  `confirmCharacterRuleSystemUpgrade`. The host runs several API majors side by side; minors are additive.
- **Rules for plugin code.** Results contain only integers; no time, no network, no `Math.random` (use `host.dice`
  and `host.random`); no `import()` and no code from text; everything system specific lives in an entry's `data`.
- **Sandbox.** A plugin cannot send requests to the backend and knows no GraphQL types. The web worker keeps only the
  ECMAScript built-ins (`lock-worker-scope.ts`), Jint offers no web API and loads no modules. The only way out is
  `host.entries.get(id)`: the plugin picks an id, the host decides how to load it. Details and limits: section "What a
  plugin can reach" in [ADR-005](14-decision-log/adr-005-generic-rule-systems-as-plugins.md).

### Sheet, workflows and theme

Decision and reasons: [ADR-011](14-decision-log/adr-011-declarative-plugin-ui.md).

- **Pack.** `values` (labels, limits, start values), `sheet`, `workflows` and `theme` are data in `pack.json`. The hooks
  `options` and `validateStep` are optional.
- **Rendering.** `CharacterSheet` and `WorkflowRunner` in `@lorewyrm/shared` know widgets, step kinds and choice types, but
  no rule system. Widgets such as `ConditionMonitor`, `SlotGrid` and `DicePool` live in the design system.
- **Theme.** A plugin sets accent colors and the heading font. Background, surfaces, borders, text and status colors always
  come from the app; `surface-tint` is accepted and ignored. `@lorewyrm/plugin-api/theme` resolves a theme to tokens for dark and light; `CampaignThemeScope` applies them to
  the routes below `/campaigns/:campaignId`. `PluginThemeReader` and Domain `RulePlugins.Themes` repeat the calculation at
  import and refuse a pair below WCAG AA. Both read `theme/theme-reference.json` and share their test vectors.
- **Characters.** Decision and reasons: [ADR-013](14-decision-log/adr-013-characters-belong-to-users.md). Domain
  `Characters`: `Character` belongs to a user and a rule system. It holds the finished `State`, an optional
  `WorkflowDraft`, its status, its `CampaignAssignment`s (at most one open) and, for a copy, its `CharacterOrigin`.
  GraphQL: `myCharacters`, `Campaign.characters` and `character(id)`; `startOwnCharacter`, `startCharacter` and
  `startCampaignCharacter` create one; `assignCharacter`, `removeCharacterFromCampaign`, `changeCharacterOwner`,
  `changeCharacterStatus` and `transferCharacter` change where it belongs; `saveCharacterDraft`,
  `startCharacterWorkflow`, `completeCharacterWorkflow`, `deleteCharacter` and `restoreCharacter` work on the character
  itself. `CharacterAccess` is the one place that decides who sees and changes a character: its owner and the game
  masters of its current campaign. `CharacterRules` picks the plugin version.
- **Play values and stored calculation.** Decision and reasons:
  [ADR-022](14-decision-log/adr-022-play-values-and-stored-calculation.md). `Character.play` (hit points, slots,
  conditions, inventory, overrides, notes) changes with the merge patch of `changeCharacterPlay`;
  `Character.calculation` holds the last derived stats and rolls, `Character.lockedOptions(locale)` what is not open now.
  The stored calculation also names the content packs whose entries it used, with their versions (not in the API).
  `refreshCharacterCalculation` and `discardCharacterWorkflow` complete it. `startNpcCharacter` creates the character of an
  NPC, which `NpcStatblock.characterId` refers to.
- **Aliases.** `changeCharacterAliases` changes the other names of a character, by which texts link to it.
- **Character pages.** `/characters` ("My characters") and `/campaigns/:campaignId/characters` share the cards, the
  sheet and the workflow. The rules come from `Character.rulePlugin`, so a character works without a campaign.

### The plugin version for a client

Decision and reasons: [ADR-041](14-decision-log/adr-041-separate-versions-of-app-api-plugins-and-packs.md).

- **Header.** Web app and Studio send the API versions of their shims (`supportedApiVersions`) as `X-Plugin-Api` with every GraphQL
  request, separated by commas. `Campaign.rulePlugin` and `Character.rulePlugin` return the highest release in the pinned major that
  this client can run. Without a valid version in the header they return the highest one.
- **The server calculates with the highest version**, whatever the header says. `Character.isCalculationOutdated` compares the stored
  calculation with that version, so an older client does not ask for a new calculation again and again. It also compares the used
  content packs with the installed ones, so a correction in a pack reaches the characters.
- **`stateVersion`** of a character and of an own stat block is the plugin version whose shape its data has. A new one takes
  the version of the client that made it, a copy that of its source. After that only a migration moves it, or saving a stat block.
  An edit may send the version it is based on; when a migration came in between it is refused instead of writing the old shape.
- **Migration.** `CharacterLoader` and `StatblockMigrator` migrate what is older than the plugin in use before a use case works
  with it, through the hooks `migrate` and `migrateStatblock`. An install and a confirmed major also create a `MigrationRun`, which the
  `MigrationRunDispatcher` works off in the background with a lease, so that another replica goes on after a restart. A run keeps a
  backup of everything the hook changed (collection `migrationItems`, deleted by a TTL index after 30 days). What failed or was
  taken back has a `MigrationHold`: playable with stored values, no other changes, and only a higher version tries again.
  `Character.RefusedMigrations` remembers that per major line, also when the hold ends with a change of campaign. What waits
  for a locked book has one too, and is tried again when it is opened with the book open. Administrators see and take back runs under `/admin/migrations`. See
  [ADR-042](14-decision-log/adr-042-migration-and-cleanup-of-plugin-data.md).
- **Update hint.** When a plugin is installed but the client can run none, `rulePluginNeedsClientUpdate` is true and `RulesBoundary`
  shows `RulesNeedUpdate` instead of sheet and workflows. `Platform.clientUpdate` says how: reload the page (web) or open the update
  settings (Studio). The character page shows the stored calculation below the hint.
- **Replaced versions.** After an install, and at every server start for the bundled plugins, `RulePluginInstaller` deletes the older
  versions of the same major line (`PluginUpdatePolicy.Superseded`). The highest version per older API minor stays, and a prerelease
  deletes no release. The collection `removedRulePlugins` keeps number and checksum, so a deleted version cannot come back; only a
  `-dev` version takes other content again. It also keeps the `replaces` of that version's `pack.json`. A failed deletion is logged and tried again when this or a newer version is installed.
- **Asking for a deleted version.** `rulePlugin(systemId, version)` answers with the current version of the same major line that the
  client can run. Clients take the version from the answer, not from their request.
- **`GET /api/plugin-host`** answers without sign-in with `apiVersions`, `buildId` (the commit) and `plugins`. Only
  `administrator` and `package-publisher` also get `packs`.

### Planned: plugins and packs outside the app

The upload endpoint (see [Compendium](#compendium)) and the CLI are built, the rest is not. The sections above describe the running system; this is the
target for the releases 0.3.0 to 0.6.0.

```mermaid
flowchart LR
    Plugin["lorewyrm.plugins.dnd2024 (public)<br/>rules, SRD"] --> Cli["@lorewyrm/cli<br/>in the CI of each repository"]
    Packs["lorewyrm.packs.dnd2024 (private)<br/>one pack per book"] --> Cli
    Cli -- "POST /admin/packages" --> Server["Server<br/>checks, golden cases, import"]
    Server --> Plugins[("rulePlugins")]
    Server --> Entries[("compendium entries<br/>one layer per pack")]
```

- **Repositories.** One repository per system and automatic releases through the upload endpoint, without a deploy of the app: [ADR-039](14-decision-log/adr-039-plugins-and-content-packs-outside-the-app.md).
- **Versions.** App, plugin API, plugins and packs have versions of their own:
  [ADR-041](14-decision-log/adr-041-separate-versions-of-app-api-plugins-and-packs.md).
- **Migration and cleanup.** Every plugin version migrates the characters of all earlier ones, and replaced entry ids are resolved and
  rewritten (built). Obsolete entries, images and majors are deleted only by an administrator:
  [ADR-042](14-decision-log/adr-042-migration-and-cleanup-of-plugin-data.md).

## Compendium

Decision and reasons: [ADR-006](14-decision-log/adr-006-compendium-and-content-packs.md). Layers:
[ADR-040](14-decision-log/adr-040-compendium-entries-with-layers.md), partly built, see
[Planned: layers](#planned-layers).

- **Model.** Domain `Compendium`: `CompendiumEntry` (`<system>:<type>:<slug>`) with one `EntryLayer` per pack (localized text, sources,
  variants, image, raw rule data, facets, `schemaVersion`), `ContentPack`, `SourceAccess`, and the prerequisite specifications in `Compendium.Prerequisites`.
- **Replaced ids.** `EntryReplacements` derives from the `replaces` of all layers which former id leads to which entry. Entries are read by
  id only through `CompendiumEntryLookup`, which follows it and rewrites the rules of an entry (an architecture test keeps it so). The browser
  rewrites the rules of all entries once more with `RulePlugin.replacedEntries`, because only these pairs include the `pack.json` of the
  plugin. A run
  rewrites the stored references, one traversal per aggregate (`IReferencesEntries`). See
  [ADR-042](14-decision-log/adr-042-migration-and-cleanup-of-plugin-data.md).
- **Reading.** `CompendiumEntry.Read(SourceAccess)` returns an `EntryReading`: text, image, tags, facets and rule data of the open layer that
  wins, or only the name. A book wins over the SRD, for the SRD the layer of a plugin wins, then the pack imported first. The document
  stores the same order as `searchViews`, one per source, and search, counts and link names use the first open one.
- **Order of the books.** `SourceAccess` holds the open books in tiers, the best first: `BookRanking` builds them from `published` of the source
  and `Campaign.BookOrder`, only in `CompendiumSourceAccess`. The order of the campaign wins over the date, and its books come before those
  only the caller has open. Books in one tier are decided by the order of the layers. Everything that reads an entry follows the tiers.
- **Contradictions.** `CompendiumEntry.FindContradictions` names the open books whose layer has other rule data than the one that applies
  (`EntryRulesHash`, without texts). The import result has them as `ruleConflicts`, the campaign as `bookConflicts`.
- **Import.** `ImportContentPackCommand` validates the whole pack before writing, skips an unchanged pack, writes the layers
  of changed entries and marks the layers of dropped ones as removed. It never touches the layer of another pack; `extendedIds`
  in the result names the entries of other packs that got a layer. An entry is removed when all its layers are. `CompendiumPackStartup` imports every folder under `Compendium:PackPath`.
  A rule plugin brings the free rules in `compendium/<pack-id>/`: only sources of the kind `srd` and only its own system. `PluginCompendium`
  imports them on upload and at start, before the plugin, and only for the highest installed version the server chooses
  (`PluginUpdatePolicy.BringsCompendium`; a prerelease only with `RulePlugins:PreferPrereleases`).
  In the cluster an administrator or CI (role `package-publisher`) uploads a zip: `POST /admin/packages` sends `UploadPackageCommand`
  for rule plugins and content packs, `POST /admin/content-packs` is its alias for content packs. It checks the realm role, then every
  part of the package (`ContentPackImporter`, `RulePluginInstaller`, `GoldenCaseRunner`), and writes only when all are valid, the plugin
  last. The same version with other content is refused; only the import at start overwrites it. How to: [Content packs](03-content-packs.md).
  After every install of a plugin `FacetRefresh` calculates the filter values of the stored entries of its system again.
  Test packs: `src/packages/plugin-api/fixtures/content-packs/`, imported at the start of a test server, and `upload-packs/`, which are not; the D&D 2024 pack is built in `dnd-books`.
- **API.** GraphQL `compendiumEntries(systemId, types, search, facets, campaignId, locale, first, after)`,
  `compendiumFilters(systemId, type, campaignId, locale)` (counts of open entries only), `compendiumEntriesByIds(ids, campaignId, preferredSource, locale)` (`preferredSource` shows the version of one open book) and `checkPrerequisites(entryIds, character, campaignId)`; MCP
  `search_compendium`, `get_compendium_entries` and `check_prerequisites`. Images of entries are served by
  `/images/{id}?campaignId={guid}`. Without a campaign there is only the SRD, for
  administrators every book. `includeOwnBooks: true` also opens the books assigned to the caller; only characters ask for
  it. `onlyUnlocked: true` leaves out what only the caller may read; pickers of campaign content send it.
  `onlyAssigned: true` opens unlocked and assigned books only, also for administrators; the character of someone else sends
  it (ADR-008).
- **Books.** A pack can carry the text of its books (`BookSection`, collection `bookSections`). The filters of the entry types (facets) come
  from the plugin, a pack adds labels. GraphQL `readableBooks(campaignId, systemId, locale)`, `bookSection(campaignId, bookId, chapterId, sectionId,
  locale)` and `searchBooks(campaignId, systemId, search, bookId, locale, first, after)`. `campaignId` is optional;
  without it `readableBooks` and `searchBooks` need the `systemId`. Every use case that reads
  `IBookContentRepository` takes `ICompendiumSourceAccess` (architecture test), and a locked book answers like an unknown
  one. `bookSections` has one document per section with a layer per pack. The repository shows every book with the
  chapters of exactly one pack (`PackBook`): for an `srd` source that of the plugin, otherwise the pack imported first, then the
  lower pack id. Only packs whose chapters are open count. The name, `license` and `attribution` of the book come from the same pack. Reasons: [ADR-010](14-decision-log/adr-010-book-content-in-content-packs.md).
- **UI.** `src/compendium` in `@lorewyrm/shared` holds the entry views and rolls, `src/books` the reader. The
  routes are below `/campaigns/:campaignId/compendium`, and for everyone below `/compendium` without a campaign: the free rules, for administrators everything. The same holds for the books below `/compendium/books`: everyone reads the `srd` sources with chapters there. Markdown links `entry:<id>` open the side panel everywhere (see [Links between entries](#links-between-entries)). The
  commands `compendium.open` and `book.open` make entries and readable books findable in `⌘P` with `#`.
- **Rolls and encounters.** The rule plugin resolves rolls into expressions (`describeRolls`): GraphQL
  `CompendiumEntry.resolvedRolls(campaignId, character, slotLevel, locale)` and `characterRolls(campaignId, character)`,
  MCP `describe_entry_rolls` and `describe_character_rolls`. Encounters are rated by `difficulty`: GraphQL
  `encounterDifficulty(campaignId, partyLevels, opponents)`, MCP `rate_encounter`.
- **Unlocks.** An administrator assigns books to users (`BookLicense`), a game master unlocks their own books in a
  campaign (`BookUnlock`), an administrator any book, which assigns it to them. `ICompendiumSourceAccess` is the only place that decides which books are open in a campaign,
  for search, entries, images, rolls and encounters. Every use case that reads the compendium takes it (architecture
  test). GraphQL: `books`, `bookOwners`, `assignBook`, `revokeBook` for administrators; `Campaign.books`,
  `Campaign.hasImportedBooks`, `Campaign.hasBookOrder`, `Campaign.bookConflicts`, `unlockCampaignBook`, `lockCampaignBook`,
  `orderCampaignBooks` for game masters. The admin area
  (`/admin`, `src/pages/admin`) shows books and people and assigns from both sides. Reasons:
  [ADR-008](14-decision-log/adr-008-book-licenses-per-user-and-campaign.md).

### Planned: layers

Packs write their own layers of entries and chapters. A plugin can bring the SRD as a layer that is
always open. Not built yet: retiring a pack. See
[ADR-040](14-decision-log/adr-040-compendium-entries-with-layers.md).

## Articles

Every text of a world (the wiki) or a campaign is an `Article` aggregate in its own collection `articles`. Its scope is
the `WorldId` plus an optional `CampaignId` (null = world wiki). An article has a category from the Elarion list (`scene`
only in campaigns), an optional parent of the same scope, an `order` among its siblings, a status, a short description,
Markdown content and generic references (`field` plus target article). The fields a category offers live in
`ArticleReferenceFields` (mirrored in `@lorewyrm/shared`). A world article references only world articles; a campaign
article references its campaign and its world.

- Authorization: owner and contributors of a world write its wiki (`WorldPermission.EditContent`), game masters the articles
  of a campaign (`CampaignPermission.ViewSecrets`/`EditContent`). World readers and players see only articles with the
  status `Published`, in every list, link target, reference and MCP tool; everything else is "not found". Only
  `setArticleStatus` publishes, neither a save nor the import. See
  [ADR-035](14-decision-log/adr-035-published-articles-are-what-players-see.md).
- NPCs: a campaign article of the category `Person` has `Article.npc` (appearance, background, motivation,
  relationships, rumours, secret, stat block, loot). All but appearance and background are
  `GameMasterSecret<T>` and `null` for players, also when the NPC is published; references to articles they may not
  open, an unpublished parent and the source key are left out. See [ADR-017](14-decision-log/adr-017-npcs-are-articles.md).
- Order: `reorderArticles` takes the complete ordered sibling list and writes `order = index` in one bulk write.
  Without `order`, siblings sort by category group, then name.
- Scenes: a scene keeps its transitions (target scene plus an optional condition), in order and also into other plots of
  the campaign. "Comes from" is derived from them, never stored. `setSceneTransitions` and `updateArticle` replace the
  list, `Campaign.sceneTransitions` returns all links of a campaign. Links to a deleted scene are hidden and come back
  with it. See [ADR-015](14-decision-log/adr-015-scene-transitions-on-the-source-scene.md).
- People, in a campaign and in a world, have a role as free text (`Article.role`; leaving it out of `updateArticle` keeps
  it, an empty text removes it) and the references `faction` and `location`. For older clients the API also returns and accepts
  the former names `affiliation` and `residence`, and takes a `role` reference as text. A role taken from an article that is hidden from players stays
  hidden from them until it is saved as text. See
  [ADR-031](14-decision-log/adr-031-fields-of-a-person.md).
- Aliases: up to 20 other names, changed with `updateArticle` (leaving them out keeps them). Texts link by them.
- Delete is soft with undo; children of a deleted article show at the top level until it is restored.
- NPC area: `/campaigns/:campaignId/npcs[/:articleId]` for every member. `Campaign.npcs` returns the list with the role
  and the names of faction and location, `Article.appearsIn` the plots, scenes and encounters that name an NPC (computed, game masters
  only), `Statblock.npcs` the NPCs that use a stat block, and `setNpcStatblock` changes only the stat block. The trees of
  Articles and Plan leave NPCs out, except one that holds another article. `/articles/:id` and `/plan/:id` of an NPC lead to
  the NPC area, `/npcs/:id` of another article to `/articles/:id`.
- Navigation: for game masters Plan is one item, with Plots & scenes, NPCs, Stat blocks, Articles and Encounters in a
  second row (`CampaignPlanNavigation`). Players get NPCs in the first row.
- Frontend: routes `/worlds/:worldId/wiki[/:articleId]` and `/campaigns/:campaignId/articles[/:articleId]`, a sortable
  `Tree` (drag or Alt+↑/↓) and one `DocumentLayout` for reading and editing.
- Plan mode: `/campaigns/:campaignId/plan[/:articleId]`, game masters only. It shows the same articles, but the tree
  holds only top-level articles with a plot or a scene, and everything below them. A plot lists its scenes and side plots
  and shows the scene graph below the text (`@lorewyrm/design-system/flow-graph`, loaded on demand: React Flow for the
  canvas, dagre for the layout). Everything the graph can edit is also in the scene editor.

## Links between entries

Decision and reasons: [ADR-021](14-decision-log/adr-021-links-between-entries.md).

- **Index.** `Campaign.linkTargets` and `World.linkTargets` return the names and aliases of articles, characters and stat
  blocks the caller may open, `Campaign.compendiumLinkTargets(locale)` the names of the open compendium entries.
- **Client.** `src/links` in `@lorewyrm/shared`: `LinkIndexProvider` in the app shell loads the index, `remarkAutoLink`
  links the first mention of every name in `MarkdownText`, `canLink` decides what fits a text, and `LinkScope` tells a
  text whether it belongs to a campaign or a world and to which entry. `EntryRefLink` shows the hover card and opens the
  tool Details; a modified click uses the real link.
- **Tool panel.** `src/side-tools` in `@lorewyrm/shared`: `SideToolsProvider` holds the open tool and its entry, the registry
  `coreSideTools` the tools (Compendium, Details). See [ADR-038](14-decision-log/adr-038-tool-panel.md).
- **Editor.** Every `MarkdownInput` completes `@` and `[[` to `[Name](ref:<kind>:<id>)`. The completion itself is in the
  design system and gets its options through props.

## Stat blocks

A game master's own opponents are `Statblock` aggregates in the collection `statblocks`, scoped to a campaign. `data` is
JSON by field id; the fields come from `statblock` in the pack of the rule plugin, which also reads a compendium entry
into data and describes data for display. See
[ADR-014](14-decision-log/adr-014-custom-stat-blocks.md).

- A copy (`copyCompendiumEntryToStatblock`) holds all values. A unique opponent has a base (`baseEntryId` or
  `baseStatblockId`) and stores only what differs; `Statblock.view` returns the resolved data, batched by a data loader.
- Authorization: `CampaignPermission.ViewSecrets`/`EditContent`; everyone else gets "not found" and an empty list.
- Source keys are unique among the live stat blocks of a campaign. Delete is soft with undo.
- Encounters: `EncounterOpponentInput` takes `entryId` or `statblockId`, also in the MCP tool `rate_encounter`. MCP has
  `list_`, `get_`, `create_`, `update_`, `delete_`, `restore_statblock` and `copy_monster_to_statblock`.
- Frontend: route `/campaigns/:campaignId/statblocks[/:statblockId]`. `StatblockPicker` picks a monster or an own stat
  block; NPCs use it, and the encounter builder too, where it also lists the NPCs of the campaign.

## Encounters

An `Encounter` is its own aggregate (collection `encounters`), scoped to a campaign. See
[ADR-020](14-decision-log/adr-020-encounters.md).

- Combatants: each row has exactly one source (compendium entry, own stat block or NPC), a side (enemy or ally), a
  quantity and loot (an entry or a text, like the loot of an NPC; the rules are shared in `LootReferences`).
- Participants: null means every active character of the campaign. The domain decides with `ParticipantsAmong` who counts
  and with `Opponents` whom they fight.
- Difficulty: `Encounter.rating` asks the rule plugin (`difficulty`) and is never stored. It returns the difficulty or an
  `issue` with the names of the opponents it is about. `OpponentLoader` resolves the opponents, also for
  `rateEncounter` and the MCP tool `rate_encounter`, and a data loader batches all encounters of a list.
- Links: `linkEncounterToScene` and `linkEncounterToSession`; the scene and the session derive their list.
- Authorization: `CampaignPermission.ViewSecrets`/`EditContent`; everyone else gets "not found" and an empty list.
- Delete is soft with undo. The MCP tools for stored encounters are listed under [Data MCP](#data-mcp).
- Frontend: route `/campaigns/:campaignId/encounters[/:encounterId]`. Every change is saved at once (`useQueuedValue`),
  and every mutation returns the new rating. `LinkedEncounters` shows them on a scene and in a session.

## Members and invitations

Members and open invitations belong to the `Campaign` and `World` aggregates. Both hold an `InvitationBook<T>` with the
open and the recently withdrawn invitations. See
[ADR-009](14-decision-log/adr-009-invitations-by-link-and-verified-email.md).

- Roles: a campaign has game masters (at least one) and players, a world has one owner, contributors and
  readers. Transferring the ownership makes the previous owner a contributor.
- Inherited members: every member of a live campaign is a reader of its world. `MongoWorldRepository` derives this from the
  campaigns on every read, nothing is stored on the world. When the owner sets a role (`changeWorldMemberRole`), the
  person becomes a direct member and stays without a campaign. Starting a campaign in a world needs `EditContent`. See
  [ADR-029](14-decision-log/adr-029-inherited-world-members.md).
- Authorization: `ManageMembers` (game masters, world owner) for every change, and to see emails and invitations.
  Other members see names and roles, everyone else gets "not found".
- Accept and decline: from the dashboard (`myInvitations`) or the link `/invitations/:token`. The web login returns to
  the link through `returnUrl`.
- Mail: inviting by email also queues a mail with the link (`InvitationMailer`), in the UI language of the inviter. A
  known user, a plain name and a restored invitation send none.
- Undo: `restore…` commands bring back a removed member or a withdrawn invitation within ten minutes.
- Concurrent changes: campaign, world and article documents carry a `version`. A save only goes through when the
  document still has the version that was loaded, otherwise it is refused with a `ValidationError` and nothing is
  written. Documents without a `version` count as never saved since the field exists. A new order of articles raises
  the `version` too.
- Frontend: routes `/campaigns/:campaignId/members`, `/worlds/:worldId/members` and `/invitations/:token`. The context
  bar shows the modes of a campaign (Overview, Sessions, Plan, Articles, Stat blocks, Members; players see NPCs
  instead of Articles, and no Plan) and a world (Overview, Wiki, Members).

## Sessions and notifications

A `Session` is its own aggregate (collection `sessions`), not part of `Campaign`, so votes never collide with campaign
edits. See [ADR-016](14-decision-log/adr-016-sessions-and-notifications.md).

- Lifecycle: draft, date poll, scheduled, played. Every transition is a method that guards itself; there is no generic
  "set status". Played is set by hand. A scheduled session whose day has passed is only grouped under "Past" in the app.
- Dates are `LocalDateTime` without a time zone, like the slots of the rhythm. The server never compares them with
  "now"; the client passes its local time. `Campaign.freeSessionDates` follows the rhythm and leaves out taken days.
- Authorization: members read sessions and polls, players vote and propose, game masters change everything else. The
  preparation (scenes, prep tasks, guest world) is a `GameMasterSecret` and null for players.
  `World.guestCampaigns` lists only campaigns whose secrets the viewer may see.
- Votes and player proposals reload and retry when another player saved first. Game master changes are refused with the
  usual `ValidationError`.
- Undo: deleted sessions and removed proposals can be restored with their votes, a cancelled poll can be reopened.
- Notifications: one document per recipient in `notifications`, kept for 90 days, without text (the client translates).
  `SessionNotifier` writes them after the session; a failure is logged and does not fail the command. The actor never
  gets one.
- Frontend: route `/campaigns/:campaignId/sessions[/:sessionId]`. The bell in the app header refreshes every 60 seconds
  while the tab is visible. It has its own `QueryBoundary`, so it cannot break the shell.

## Running a session

The run of a session (`Session.Run`) holds the path through the scenes, the live notes and the fights. See
[ADR-023](14-decision-log/adr-023-running-a-session.md).

- Commands: `changeSessionPath`, `changeSessionNotes`, `startSessionFight`, `changeSessionFight`, `endSessionFight` and
  `reopenSessionFight`. All need `CampaignPermission.EditContent`; `Session.run` is null for players.
- A fight is keyed by its encounter. `CombatantSourceLoader` reads the stat blocks for the rating and for the start of a
  fight; the pack field `initiative` names the dice, the bonus and the hit points.
- Frontend: route `/campaigns/:campaignId/sessions/:sessionId/run?tab=scene|initiative&encounter=<id>`, code in
  `src/packages/shared/src/session-run/`. The rules of path, scene text, order and rolls are pure modules there. Keys:
  `1` to `9` take a transition, `Backspace` steps back.
- While this route is open, the commands that open an article, a stat block or a character use the side panel.

## Session logs

Every member writes log entries (`SessionLog`, collection `sessionLogs`). See
[ADR-027](14-decision-log/adr-027-session-logs.md).

- `Session.logs` is a resolver and holds only the entries the viewer may read. `SessionLog.IsVisibleTo` decides: own entries
  always, player entries after their release, the game master log for players once the session is `Played`.
- Commands: `addSessionLog`, `updateSessionLog`, `deleteSessionLog`, `restoreSessionLog`, `setSessionLogRelease` (player
  entries) and `setSessionLogSecretRelease` (secret part of a game master log). Only the author may send them.
- Frontend: section "Session log" of the session page, code in `src/packages/shared/src/session-logs/`. `?writeLog=1` opens
  the editor; `session-log-draft.ts` fills it from the path and the live notes.

## Print views

See [ADR-026](14-decision-log/adr-026-print-views.md).

- Routes next to the app shell, not inside it: `/campaigns/:campaignId/characters/:characterId/print[/spells]`, the same below
  `/characters/:characterId`, `/campaigns/:campaignId/compendium/print` (`id`, or the filters of the list) and
  `/campaigns/:campaignId/statblocks/:statblockId/print`. `lang` sets the language of the print.
- Code in `src/packages/shared/src/print/`, paper components in `design-system/src/components/print/`.

## Mail

See [ADR-018](14-decision-log/adr-018-mail-through-an-outbox-and-smtp.md).

- Use cases queue a finished `MailMessage` through the port `IMailOutbox` (collection `outgoingMails`). The
  `MailDispatcher` claims due mails with a lease, sends them over SMTP (MailKit) and retries with a growing delay.
- `MailLayout` renders text and HTML in the Lorewyrm design. The logo is `src/web/public/mail/lorewyrm-logo.png`, written
  by `npm run build:brand`.
- The app host passes the SMTP server as the connection string `mail`
  (`Endpoint=smtp://host:587;Username=…;Password=…;From=…;FromName=…`): locally Mailpit, in the cluster Mailtrap. It
  passes the base of all links as `App__PublicUrl`.
- Both Keycloak realms send their own mails (confirm the email, reset the password) through Mailtrap too
  (`infrastructure/mail.tf`). The Keycloak in the cluster cannot reach a local Mailpit.

## Data MCP

`/mcp` gives an agent the operations of the UI with the rights of the signed-in user. The tools live in
`src/DmTool.Server/Mcp`, one class per area:

| Area | Tools |
|---|---|
| User, worlds, campaigns | `get_viewer`, `list_worlds`, `get_world`, `create_world`, `list_rule_systems`, `list_campaigns`, `get_campaign`, `get_campaign_overview`, `create_campaign` |
| Members | `list_campaign_members`, `list_world_members`, `list_known_people`, `invite_to_campaign`, `invite_to_world` |
| Content | `search_content`, articles (with NPCs and scenes; `set_article_status` publishes and hides), stat blocks |
| Characters | `list_my_characters`, `list_campaign_characters`, `get_character` |
| Encounters | `list_`, `get_`, `create_`, `rename_`, `delete_`, `restore_encounter`, combatants, participants, links, `rate_saved_encounters` |
| Sessions | `list_sessions`, `get_session`, `list_free_session_dates`, `create_session`, `schedule_session`, the date poll, prep tasks, scenes |
| Session logs | `list_session_logs`, `add_`, `update_`, `delete_`, `restore_session_log`, `release_session_log`, `release_session_log_secret` |
| Compendium, rules | `search_compendium`, `get_compendium_entries`, `check_prerequisites`, rolls, `rate_encounter` |

- A tool sends existing commands and queries and maps the result. Rights and book licenses are checked only in the handlers, so
  the agent of a player gets what the player sees. An architecture test allows tools nothing but `IMediator`.
- One tool is one command, as in the UI. Creating and filling an encounter are two calls, so a failure leaves no half-done
  change unnoticed. Only `get_campaign_overview` joins several queries, as short lists.
- `search_content` searches names and aliases (the link targets), not the text of articles.
- Dates are texts in the local time of the group (`2026-12-04T19:00`).
- Tools that notify or mail others say in their description that they need the user's consent.
- Agents outside the Studio connect directly: [`06-connect-agents.md`](06-connect-agents.md). `/mcp` is stateless and serves
  only POST; GET and DELETE get a 405.
- Left out: the book reader and the rest of the lifecycle (rename, delete or play a session, cancel a poll, character
  workflows).

## Authentication (Keycloak)

- Keycloak runs on the shared k3s cluster (`https://auth.lehmamic.ch`), set up in the repo `infrastructure-as-code`
  (`platform/keycloak.tf`). Realms, clients and scopes are Terraform in this repo (`infrastructure/`, own HCP
  workspace `lorewyrm`):
  - Realm `lorewyrm` for production, realm `lorewyrm-local` for local development (`aspire run` and the Studio in
    development sign in against it, test user `test@lorewyrm.local`). No local Keycloak container.
  - Clients `lorewyrm-web` (confidential, the API's BFF) and `lorewyrm-studio` (public, PKCE, redirect
    `http://127.0.0.1:47813/callback`). The client scope `lorewyrm-api` puts the audience `lorewyrm-api` into the access
    token, the API accepts nothing else.
  - Agents outside the Studio use the public client `lorewyrm-mcp` (PKCE, consent page) or identify themselves with a Client ID
    Metadata Document (`infrastructure/keycloak-cimd.tf`, needs the Keycloak feature `cimd`). Clients from such documents get
    the default scopes of the realm, so `lorewyrm-api` and `lorewyrm-administrator` (carries the role `administrator`) are among
    them ([ADR-034](14-decision-log/adr-034-agents-outside-the-studio.md)).
  - Own theme (template `WorldBuilder.AppHost/Keycloak/`), texts EN/DE: still open.
  - Realm role `administrator`: may act on the whole installation (upload content packs, assign books, read every book). Assigned by hand in
    production. Use cases ask `IAuthorizationPolicy.EnsureAdministrator()`.
  - Confidential client `lorewyrm-publisher` (client credentials, no user) for CI of the plugin and pack repositories. Its service
    account has the realm role `package-publisher`: may upload packages, but is no administrator. The upload asks
    `IAuthorizationPolicy.EnsurePackagePublisher()`, which administrators pass too.
- **API:** `/graphql`, `/mcp` and `/admin` accept a Bearer token (validated against JWKS) or the BFF cookie and never redirect to
  login (ADR-007). Only `/bff/login` starts the login.
- **Web app:** backend-for-frontend in the API (like ADR-008, but without Next.js). The token never reaches the
  browser.
  - The API performs login and logout with Keycloak via the OpenID Connect handler of ASP.NET Core and keeps the
    session in an encrypted `HttpOnly`, `Secure`, `SameSite=Strict` cookie. The refresh runs
    only on the server side.
  - Endpoints: `/bff/login` (`returnUrl`, and `locale` for the language of the login page), `/bff/logout` (with a redirect to Keycloak's end-session endpoint),
    `/bff/user`.
  - The web app and the API run under the same origin: the API serves the built web app from `wwwroot`, locally the
    Vite dev server proxies `/graphql`, `/mcp`, `/bff`, `/api`, `/signin-oidc` and `/signout-callback-oidc` to the API. So
    there is no CORS.
  - CSRF protection: `SameSite=Strict`, and in addition the API requires a custom header on `/graphql`
    and `/admin` (`X-CSRF: 1`).
  - The API knows two schemes: cookie (web app) and Bearer (Studio, agent). Both lead to the same
    `ICurrentUser`.
  - Plain ASP.NET Core, no Duende BFF (license).

```mermaid
sequenceDiagram
    participant B as Browser (web app)
    participant A as API
    participant K as Keycloak
    B->>A: GET /bff/login
    A-->>B: 302 to Keycloak
    B->>K: Login
    K-->>B: 302 to /signin-oidc with code
    B->>A: Code
    A->>K: Exchange code for tokens
    A-->>B: Session cookie (HttpOnly, SameSite=Strict)
    B->>A: POST /graphql with cookie and X-CSRF
    A-->>B: Data
```

- **Studio:** OIDC Authorization Code + PKCE via the system browser with a loopback redirect (RFC 8252). Tokens
  are stored encrypted via Electron's `safeStorage`, refresh only in the `main` process.

```mermaid
sequenceDiagram
    participant M as Studio (main)
    participant S as System browser
    participant K as Keycloak
    participant A as API
    M->>S: Open login URL with PKCE
    S->>K: Login
    K-->>M: Redirect to http://127.0.0.1:<port> with code
    M->>K: Exchange code + verifier for tokens
    M->>M: Tokens in safeStorage
    M->>A: POST /graphql with Bearer
    A-->>M: Data
```

- **Agent:** talks to `/mcp` through the Studio with the user's token, or directly with its own. It may do exactly what the user may do in the
  campaign.
- The profile belongs to the application, linked via `sub` (ADR-009). Permissions (role in the campaign, unlocking
  licensed books) are decided by the domain, and the API exposes them as `viewerCan…`. Every use case checks them
  through `IAuthorizationPolicy`, and secrets reach only game masters
  ([ADR-003](14-decision-log/adr-003-authorization-in-the-application-layer.md)).

## Tests

| Project | Content |
|---|---|
| `DmTool.<Project>.Tests` | Unit tests per project (Domain, Application, Infrastructure, Server) |
| `DmTool.ArchitectureTests` | ArchUnitNET: layering, assembly references, conventions, identity, entry points, date/time (template: `WorldBuilder.ArchitectureTests`) |
| `DmTool.IntegrationTests` | Repositories and API (`WebApplicationFactory`) against MongoDB from Testcontainers (`Testcontainers.MongoDb`) |
| `DmTool.Testing` | Shared Bogus fakers (`WorldFaker`, `CampaignFaker`, …) and helpers such as `MutableClock` |
| Plugin contract | Every rule plugin bundle against every host: script host (`plugin-api`), worker runtime (`plugin-host-worker`), Jint (`DmTool.Infrastructure.Tests`), the built worker in web and Studio (`npm run smoke`) |
| Plugin sandbox | The hostile plugin `network-access.js` in the built worker (`plugin-host-worker` and `npm run smoke`) and in Jint (`JintSandboxTests`); `tooling/plugin-sandbox.test.ts` scans `plugin-api` and `src/systems` for network APIs; `npm run deps` forbids GraphQL, Relay, network modules and `tooling/` there |
| Tools | Tests next to the code in `tooling/` (`npm run test:tooling`, part of `npm test`) |

- Framework: xUnit v3 (`xunit.v3`), runner `xunit.runner.visualstudio`.
- Test data: Bogus. Fakers needed by more than one test project live in `DmTool.Testing`.
- Mocking: NSubstitute with `NSubstitute.Analyzers.CSharp`. Auto-mocking via
  `AutoFixture.AutoNSubstitute`, only as a container for the system under test, the data comes from Bogus.
- One MongoDB container for the whole run of `DmTool.IntegrationTests` (`MongoServer`, an xUnit assembly fixture). Every
  `ApiFactory` and every `MongoFixture.NewDatabase()` gets a database of its own on it, dropped at the end of the class.
- Frontend: Vitest and Testing Library in the packages and apps.

## Aspire (AppHost)

Template `WorldBuilder.AppHost/AppHost.cs`:

- Resources: `mongo` (replica set, data volume, persistent), `server`, `web` (`AddViteApp`, fixed port 5173 because
  Keycloak only accepts registered redirect URIs). Keycloak is the cluster's (realm `lorewyrm-local` locally,
  `lorewyrm` published). Studio runs outside of Aspire and points to the local API.
- Secrets as Aspire parameters: `web-client-secret` (from `terraform output -json web_client_secrets` in
  `infrastructure/`), published also the connection string `dmtool`.
- Publish: one container, the API, which also serves the built web app (`PublishWithContainerFiles`, deviates from
  ADR-005). Helm chart via `AddKubernetesEnvironment` into the namespace `lorewyrm`, images in
  `ghcr.io/lehmamic/lorewyrm` (private, pull secret `registry-ghcr`), Ingress `lorewyrm.lehmamic.ch` for Traefik.
  TLS ends at Cloudflare, the tunnel reaches Traefik over HTTP, so the API trusts `X-Forwarded-*` (`ASPNETCORE_FORWARDEDHEADERS_ENABLED`).

## Deployment

Everything runs on one Kubernetes cluster. Terraform provides the infrastructure, Aspire generates the
workloads.

```mermaid
flowchart LR
    User((Browser)) --> Ingress
    StudioApp((Studio)) --> Ingress
    subgraph Cluster["Kubernetes cluster"]
        Ingress["Traefik (behind the Cloudflare tunnel)"]
        API["server<br/>API + web app<br/>≥ 2 pods"]
        KC["keycloak<br/>≥ 2 pods"]
        Job["migrate<br/>Job"]
    end
    Mongo[("MongoDB Atlas<br/>M0, Frankfurt")]
    PG[("PostgreSQL<br/>Keycloak only")]
    Ingress -- "lorewyrm.…" --> API
    Ingress -- "auth.…" --> KC
    API --> Mongo
    Job --> Mongo
    KC --> PG
```

### Split

| What | With what | Where |
|---|---|---|
| Cluster, registry, Keycloak, PostgreSQL (Keycloak), DNS, Cloudflare tunnel, ingress controller | Terraform | repo `infrastructure-as-code` |
| Keycloak realms, clients, scopes of the DM Tool | Terraform (HCP workspace `lorewyrm`) | `infrastructure/` |
| MongoDB Atlas project, cluster (M0, AWS Frankfurt), database user, IP access list | Terraform (HCP workspace `lorewyrm`) | `infrastructure/` |
| Deployments, services, ingress rules, ConfigMaps of the app | Aspire (`aspire publish`, Kubernetes environment) | generated from `DmTool.AppHost` |

- CI/CD with GitHub Actions: build, tests, schema diff and container images on every PR, deploy from `main`.
- ASP.NET Core data protection keys (session cookies, OIDC state) live in MongoDB, collection `dataProtectionKeys`,
  so sessions survive restarts and work across pods.
- Terraform state remote (HCP Terraform as in World Builder), `plan` on every PR, `apply` only from `main`
  (template `.github/workflows/terraform.yml`).

### Providers

The Kubernetes provider is still open: DigitalOcean, a dedicated machine at Hetzner, or bare metal. This
determines where the databases run:

| Cluster | MongoDB | PostgreSQL (Keycloak) |
|---|---|---|
| DigitalOcean | MongoDB Atlas (Free Tier M0), Terraform provider `mongodbatlas` | DigitalOcean Managed PostgreSQL |
| Hetzner | on Hetzner, in the cluster via an operator (e.g. MongoDB Community Operator), replica set with 3 members | on Hetzner, in the cluster via CloudNativePG |
| Bare metal | MongoDB Atlas (Free Tier M0) *(assumption)* | in the cluster via CloudNativePG |

- Atlas M0 is a replica set, so transactions work. Limits: 512 MB storage, shared resources, no
  backups. We do backups ourselves with `mongodump` as a CronJob until we move to a paid tier.
- If databases run in the cluster, they need persistent volumes, backups to an object storage and their own
  `PodDisruptionBudget`s.
- After the Vite build, the web app is only static files (the BFF lives in the API), the API container serves them.
- The cluster is k3s on Hetzner (`infrastructure-as-code`). MongoDB for production is not provisioned yet.

### Rolling updates

- Built: the server has `maxUnavailable: 0`, `maxSurge: 1` and a readiness probe on `/health`, which answers only after the migrations.
  The deploy workflow waits up to 5 minutes for the new pod and fails when it does not get ready; the old one keeps serving. The
  rest of this list is the target.
- Every deployment: `RollingUpdate` with `maxUnavailable: 0`, `maxSurge: 1`, at least two replicas,
  `PodDisruptionBudget`.
- Readiness via `/health`, liveness via `/alive`. Graceful shutdown: `preStop` pause, so that the ingress removes the
  pod before it stops.
- During a rollout, the old and new versions run at the same time against the same database. Every change
  must tolerate this.
- Background work (e.g. the mail outbox) may no longer assume a single replica as in World Builder:
  entries are claimed atomically (`FindOneAndUpdate` with a lease), so that every replica can process them,
  but none twice.

### No breaking changes

**Data (MongoDB): Expand and Contract**

1. *Expand:* Add the new field or new shape. The code reads the old and the new shape and writes the new one.
2. *Migrate:* An idempotent `ICollectionMigration` rewrites existing documents. The server runs all of them at every
   start, after the indexes, because old pods can still write the old shape during a rollout. There is no record of
   completed migrations. See [ADR-031](14-decision-log/adr-031-fields-of-a-person.md).
3. *Contract:* Only in a later release, when no pod and no document needs the old shape any more,
   is it removed.

- Every document carries a `schemaVersion`.
- Indexes are created idempotently, never renamed or replaced in a single step.
- Renaming is always: add the new field, migrate, remove the old field later.
- The state a plugin writes has the same promise through the hooks `migrate` and `migrateStatblock`, and the ids of entries have it
  through `replaces`. See
  [ADR-042](14-decision-log/adr-042-migration-and-cleanup-of-plugin-data.md).

**API (GraphQL, MCP): additive only**

- Fields, arguments, types and MCP tools are added. Anything that should go away is first marked `@deprecated` (MCP: marked as
  deprecated).
- It is removed once it has had no usage for two weeks. For this, the API counts every call of a
  deprecated field or tool as a metric (OpenTelemetry, with client and version as tags). A dashboard shows
  the last call per deprecated element.
- New arguments are optional, enums only get new values, and clients must tolerate unknown values.
- CI compares the exported `schema.graphql` with the one from `main` and fails on breaking changes
  (e.g. `@graphql-inspector/cli diff`).
- Studio is installed and lags behind. The API states a `minimumStudioVersion`, Studio
  updates itself via `electron-updater` and only locks itself below this version. Until then, the
  API must serve older Studios. The two-week rule applies here too: if an old Studio still calls a deprecated
  field, it stays.

**Keycloak:** realm changes additive only (new clients, roles, scopes). A client or a role is only
removed when no release uses it any more.

## Open points

- Local cache in Studio: when, and whether offline writing (conflicts during sync) is part of it.
- Kubernetes provider: DigitalOcean, a dedicated Hetzner machine or bare metal.
- Where the metrics for the usage of deprecated APIs go (Datadog, Grafana; the Aspire dashboard is not enough).
