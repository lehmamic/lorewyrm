# DM Tool

Tool for game masters running tabletop RPG campaigns. Monorepo with npm workspaces and a .NET solution.
**All agent instructions live in this file.** `CLAUDE.md` contains nothing but `@AGENTS.md`.

- Architecture: `docs/02-architecture.md`. Deployment: `docs/07-deployment.md`. Decisions: `docs/14-decision-log/index.md`.
- `docs/02-architecture.md` holds only what shapes the system across features: parts, boundaries, aggregates and shared mechanisms. **NEVER**
  describe a feature, its routes, API fields or classes there.
- The template is `world-builder` (`~/Data/Repositories/world-builder`). Where nothing is said here, its `AGENTS.md`
  and decision log apply, except for its rules about writing ADRs (see "Decision log" below), with the deviations from
  `docs/02-architecture.md` (MongoDB instead of Marten, Vite instead of Next.js).
- `prototype/` is the clickable throwaway prototype with its own rules (`prototype/AGENTS.md`). Do not take code
  from there without adapting it to the rules here.
- Write code, documentation and commit messages in English.

## Projects

| Path | Content |
|---|---|
| `infrastructure/` | Terraform: Keycloak realms and clients (mail through Mailtrap), MongoDB Atlas (HCP workspace `lorewyrm`) |
| `src/packages/design-system/` | `@lorewyrm/design-system`: tokens, components, theme. No domain logic, no Relay, texts only through props |
| `src/packages/shared/` | `@lorewyrm/shared`: pages and domain components for web app and Studio, Relay environment, i18n, ports (`PluginHost`, `Platform`) |
| `src/packages/plugin-api/` | `@lorewyrm/plugin-api`, published on npm: rule plugin contract (JSON Schema, generated types, `definePlugin`), host scripts (`./host`), test kit (`./testing`), fixture plugins. No runtime dependencies |
| `src/packages/cli/` | `@lorewyrm/cli`, published on npm: `lorewyrm plugin build\|test\|release\|dev`, `pack validate\|check-options`, `inspect`, `upload`. Knows no rule system and no rule of this repository. In here run it from source with `node tooling/lorewyrm.ts` |
| `src/packages/browser-sign-in/` | `@lorewyrm/browser-sign-in`, private: PKCE and loopback callback, bundled into the CLI and the Studio `main` |
| `src/packages/plugin-host-worker/` | `@lorewyrm/plugin-host-worker`: web worker adapter of `PluginHost`, imported only by the composition roots |
| `src/systems/<id>/` | Own rule system plugins (`@lorewyrm/system-<id>`): `manifest.json`, `pack.json`, `src/system.ts`, `golden.json`, `migrations/fixtures/<version>/` |
| `src/web/` | `@lorewyrm/web`: Vite app, a thin shell around `@lorewyrm/shared` |
| `src/studio/` | `@lorewyrm/studio`: Electron app (`main`, `preload`, `renderer`) with `electron-vite`, macOS and Windows. Local agents in `src/main/agents/` (ADR-024), skills shipped for them in `skills/` |
| `src/DmTool.Domain/` | Aggregates, Vogen ids, rules. Only NodaTime and Vogen |
| `src/DmTool.Application/` | Use cases (Mediator), ports, Mapperly responses |
| `src/DmTool.Infrastructure/` | MongoDB adapters, mail over SMTP |
| `src/DmTool.Server/` | GraphQL (Hot Chocolate), MCP, BFF, composition root |
| `src/DmTool.AppHost/` | .NET Aspire: local orchestration and publish |
| `src/DmTool.<Project>.Tests/` | Unit tests per project |
| `src/DmTool.ArchitectureTests/` | ArchUnitNET: layering and assembly references |
| `src/DmTool.IntegrationTests/` | Repositories and API against MongoDB from Testcontainers |
| `seed/` | Invented sample world and campaign for `npm run import:seed` and the integration tests. Never real content |
| `src/DmTool.Testing/` | Shared Bogus fakers and test helpers (`MutableClock`) |

## Commands

- `npm install` in the root, then `npm run typecheck`, `npm test` and `npm run build`.
- `npm run lint` (ESLint with typed rules, compiles Relay first), `npm run lint:fix` (also sorts the imports).
- `npm run deps`: dependency rules (`.dependency-cruiser.cjs`, `tooling/check-workspace-dependencies.ts`), also in CI.
- `npm run test:tooling`: tests of the tools in `tooling/`, next to the code (`*.test.ts`); part of `npm test`.
- `npm run build:systems`: builds every rule plugin (`src/systems/*` and the fixtures in
  `src/packages/plugin-api/fixtures/plugins/*`) to `dist/` with esbuild and checks manifest, pack and golden cases
  against the schema, through the code of `lorewyrm plugin build`. `dotnet test` and the server need it first; the plugin and worker tests run it themselves.
- `npm run packs:validate -- <folder>`: checks a compendium content pack (`pack.json` and `images/`)
  against the schema and the import rules. Test packs live in `src/packages/plugin-api/fixtures/content-packs/`.
  The server imports every pack folder under `Compendium:PackPath` at start; locally set it in the AppHost
  configuration (`dotnet user-secrets set "Compendium:PackPath" <dnd-books>/dist/compendium --project src/DmTool.AppHost`).
  `RulePlugins:PreferPrereleases` (`true`, set the same way) lets the local server choose plugin prereleases and import their packs, for
  `lorewyrm plugin dev --target local`. It counts only in the environment Development.
  Book content never goes into this repository. Books are closed until an administrator assigns them (Administration > Books or People)
  and a game master unlocks them in a campaign, also locally.
- `node tooling/extract-srd.ts --pack <folder> --names <file>`: writes the SRD 5.2.1 to `src/systems/dnd-2024/srd/`
  (generated, never edit by hand). `npm run packs:check-options -- <folder>`: plays every class and subclass of
  a content pack to level 20. See `docs/03-content-packs.md`, step 7.
- `node tooling/lorewyrm.ts inspect <folder|zip>`: HTML report of what a plugin or content pack contains, its gaps, and the differences to a
  reference, another version or a server. Of a book pack it is private.
- `npm run packs:upload -- <folder|zip> --target local|production [--dry-run]`: checks a rule plugin or content pack and uploads it to a
  running server. Signs in through the browser, or with `LOREWYRM_PUBLISHER_SECRET` as the client `lorewyrm-publisher`; needs the realm role `administrator` or `package-publisher`. See `docs/03-content-packs.md`.
- `POST /admin/packages` takes rule plugins and content packs as a zip (`?dryRun=true` only checks), `/admin/content-packs` content packs
  only. Every change needs a new version. A new part of a package is checked in `UploadPackageCommandHandler` before anything is written.
- `npm run import -- --target local|production --wiki <folder> --prototype <folder> [--dry-run]`: imports a Markdown wiki
  and prototype campaigns through the GraphQL endpoint; the source overwrites. `npm run import:seed` fills a local server
  from `seed/`. A new type is one importer in `tooling/import/`. See `docs/04-import.md`.
- `npm run schema:types`: regenerates `src/packages/plugin-api/src/v1/schema-types.ts` from the JSON Schema. A test
  fails when it is stale.
- Once per clone, for `git blame` without the formatting commit: `git config blame.ignoreRevsFile .git-blame-ignore-revs`.
- `npm run format` (Prettier writes), `npm run format:check` (CI).
- `npm run typecheck` runs TypeScript 7 (package `typescript-7`). The package `typescript` is 6.0, only for
  typescript-eslint and the editor. Never call a bare `tsc` in a script: both packages ship one.
- CI: `.github/workflows/build.yml` runs `typecheck`, `lint`, `deps`, `format:check` and `test` on every pull
  request, in a second job `build:systems` and `dotnet test src/DmTool.slnx`, and in a third `pack:check:linux` with the check below.
- `npm run packages:check`: builds the npm packages in `tooling/npm-packages.ts` (script `build:package` of each, into its `dist/`). For a
  version that is not on npm yet it runs `npm publish --dry-run`, for one that is it fails when the content differs. Also in CI.
- **MUST** raise the version of `src/packages/cli/package.json` when its built content changes, also after a change of `browser-sign-in`. It
  allows `@lorewyrm/plugin-api` by a range: a new major of the API needs a new range.
- Publishing the npm packages: workflow `.github/workflows/publish-packages.yml`, after every successful deploy of `main`. It publishes
  each version that is not on npm yet and sets the tag `<package>@<version>`. Started by hand it publishes `<version>-next.<n>` with the npm
  tag `next`. **NEVER** publish or tag by hand.
- Release of the Studio: workflow `.github/workflows/release.yml`, started by hand with the version of
  `src/studio/package.json`. Needs `docs/releases/<version>.md`. See `docs/05-studio-release.md`.
- `npm run pack:check --workspace=@lorewyrm/studio` packs the Studio for macOS without a certificate,
  `node tooling/check-packed-studio.ts <path to the .app>` starts a terminal through its packed `node-pty` (no window).
  Pull requests do the same for Linux (`pack:check:linux`), because GitHub often has no free Mac. After an update of `electron`,
  `electron-builder` or `node-pty`, or a change of `electron-builder.yml`: run `pack:check` on a Mac or start the workflow **Studio on macOS**.
  `DM_STUDIO_UPDATE_FAKE=<version>|none|error` fakes the update server in an app that is not packed.
- `npm run skills:update`: updates the skills of others in `src/studio/skills/` (those in `skills-lock.json`) with the `skills` CLI;
  read the diff before the commit, never edit them by hand. A new one: in that folder `npx --no-workspaces skills@<version of the script> add <source> --skill <name> -a codex -y`,
  plus its license in `THIRD-PARTY-NOTICES.md`. They have to make sense without code.
- Own skills (`autor`, `dungeon-master`, `charakter`) lie in the same folder without a lock entry and are edited there with the
  `skill-creator` skill. Each is one self-contained `SKILL.md`, because an agent without files cannot open a second one. Their evals
  are in `src/studio/skills/evals/` and are not shipped; run them again after a change of a skill.
- `npm run smoke`: starts the **built** web app (`vite preview`, headless Chromium) and the **built** Studio
  (`src/studio/out`, Playwright `_electron`, temporary user data, `DM_STUDIO_HIDDEN=1`: no window, no Dock icon, never
  takes the focus) without a backend, and fails on an empty `#root`,
  an uncaught error, a console error or an API call that is not stubbed. Run `npm run build` before; it builds
  nothing. Specs live in `smoke/`; a new route is one line in `smoke/smoke-routes.ts`, a route that loads data stubs
  it in `smoke/stub-api.ts` (web) and the `studio:graphql` handler in `smoke/studio.smoke.ts`. The create flow (world,
  campaign with a rule system, dashboard, session, encounter, running the session with scenes and initiative) lives in `smoke/flow.ts` and runs in both apps against the stateful stub
  `smoke/smoke-graphql-store.ts`; keep that file free of imports, since the Studio injects its source into `main`, and
  add a
  mutation a flow needs there. `smoke/character-flow.ts` builds a D&D character through every step, assigns it to a
  campaign, plays it and levels it up, with invented compendium entries in the same store.
  `smoke/srd-character-flow.ts` builds a cleric with the free rules only. Print routes have no app shell: check them in
  `smoke/print-views.ts`, not in `signedInRoutes`. Once per Playwright
  version: `npx playwright install --only-shell chromium`. The preview port is derived from the
  worktree path, so parallel worktrees do not collide; `SMOKE_WEB_PORT` overrides it.
- `node tooling/verify/verify.ts --help`: starts the real app of this checkout (server, MongoDB, mail, local sign-in) and drives it in the web app,
  in the Studio (`--on studio`), over MCP and over the API, without a window. `verify.ts smoke` builds and runs the smoke tests. See `tooling/verify/README.md`. The skill `verify` (`.claude/skills/verify/`) says how to prove a change with it. **MUST** keep its
  feature map in `features/` in step with a change of a mapped feature. A step that is missing goes into `tooling/verify/steps.ts`, not into a
  throwaway script. `npm run test:tooling` tests it and needs the headless Chromium.
- `npm run showcase`: all design system tokens and components on http://localhost:6006.
- `npm run build:brand`: regenerates logo SVGs, favicons and Studio icons from `logo-paths.ts`.
- `npm run dev:web`, `npm run dev:studio`.
- `npm run relay`: Relay artifacts (`__generated__/`, git-ignored) for all projects from the root `relay.config.json`.
  `dev`, `build`, `typecheck` and `test` of each workspace run it first.
- `npm run lingui:extract`: updates the `.po` catalogs from the root `lingui.config.ts`.
- `npm run schema:export`: writes `src/schema.graphql` from the server. `GraphQLSchemaTests` fails when it is stale.
- `dotnet build src/DmTool.slnx`, `dotnet test src/DmTool.slnx`.
- Everything together locally: `aspire run` in `src/` (Mongo, Mailpit, server, web on http://localhost:5173). Mails
  of the server land in Mailpit on http://localhost:8025. Sign-in goes to the realm
  `lorewyrm-local` on https://auth.lehmamic.ch. Once:
  `dotnet user-secrets set "Parameters:web-client-secret" <secret> --project src/DmTool.AppHost`
  (`terraform output -json web_client_secrets` in `infrastructure/`, key `local`). Not `aspire secret set`: the CLI
  writes to `~/.aspire/secrets`, which this AppHost does not read, and logs the value in `~/.aspire/logs`.
- Keycloak realms and clients: Terraform in `infrastructure/` (see its `README.md`).
- Deploy: workflow `.github/workflows/deploy.yml` on every push to `main` that touches `src/` (or by hand). It runs
  `aspire deploy` in `src/` (Helm into the k3s cluster, namespace `lorewyrm`, image pull secret `registry-ghcr`
  from `infrastructure-as-code`) with `Parameters__web_client_secret` and `ConnectionStrings__dmtool` from the
  Terraform outputs, and `ConnectionStrings__mail` built from the secret `MAILTRAP_API_TOKEN` and the variable
  `MAIL_FROM`. `aspire publish -o <dir>` only generates the chart. With the repository variable
  `TERRAFORM_ENABLED=false` the Terraform workflow is skipped and the deploy reads the first two values
  from environment secrets instead (see "Terraform off in CI" in `infrastructure/README.md`).

## Decision log

- **MUST** write every ADR with the skill `007-architecture:adr`. Without that skill keep its format: Status, Context, Decision (`We will ...`, at
  most three sentences), Consequences (3 to 6 bullets), nothing else, and the whole record on one screen.
- **NEVER** write an ADR on your own initiative, also not as part of a feature or because a plan or template asks for one. When a decision seems to
  need one, ask the user once. Write it only after the user confirmed the decision (`Accepted`) or wants to propose it (`Proposed`).
- An ADR is only for a decision that shapes the structure of the system, affects several parts of it, had real alternatives and is expensive to
  reverse. Examples: rule systems as plugins, authorization in the application layer, images in GridFS.
- An ADR is not documentation of code or features. **NEVER** record how something works, the behavior of a feature, UI, fields, API versions,
  coding conventions, tool settings or the progress of a build there. Conventions go into this file, the structure of the system into
  `docs/02-architecture.md`, the rest is in the code and the pull request.
- **NEVER** edit an accepted ADR because details changed. Only a new decision replaces it: write a new ADR and set the status of the old one to
  `Superseded by ADR-NNN`.
- Numbers are sequential and never used again, also those of removed records. Add every new record to `docs/14-decision-log/index.md`.

## Before every commit

- **MUST** run `npm run lint` and `npm run format` before every commit. Both must pass.

## Code comments

- **NEVER** write comments, XML docs or JSDoc, unless the code would otherwise look like a mistake. Then one
  short line.

## Frontend

- **NEVER** use inline styling. Styled components (`next-yak`) go in `<name>.styled.tsx` next to the component.
- **MUST** put reusable components into the design system, and pages and domain components into
  `@lorewyrm/shared`. `src/web` and `src/studio/src/renderer` hold only routing, login and (in the Studio) the agent.
- **NEVER** use raw colors, spacing or fonts, always the tokens from
  `src/packages/design-system/src/tokens/`. Dark mode first.
- **MUST** build pages on `Page` or `WorkspaceLayout` and take every breakpoint from the design system: `mainArea` inside a page,
  `viewport` in the shell and in portals. **NEVER** hide sideways overflow, fix the element that is too wide.
- **MUST** build UI from `@lorewyrm/design-system` (see its `README.md`) before writing own styled elements. Its
  components follow shadcn/ui on Radix primitives. **NEVER** use native `<select>` or date/time inputs: use
  `Select`, `Combobox`, `DatePicker`, `TimePicker`, `DateTimePicker`.
- **MUST** add a test with an axe check (`expectNoAxeViolations`) for every new design system component and show
  it in the showcase. `src/tokens/tokens.test.ts` guards tokens, raw colors, inline styles and native controls.
- **NEVER** use `Date`. Dates, times and durations are js-joda values (`LocalDate`, `LocalTime`, `LocalDateTime`,
  `Instant`, `Duration`), compared with `equals`. GraphQL scalars go through the codecs in `@lorewyrm/shared`
  (`parseLocalDate`, `serializeLocalDate`, …), text through `useDateFormat()`. See
  `docs/14-decision-log/adr-002-js-joda-for-dates-and-times.md`.
- **NEVER** load API data outside Relay. Fragments live with the component that renders them.
- **MUST** load the data of a view with `useLazyLoadQuery`, so that a refresh finds the query. A list that loads more pages also
  calls `useRefreshLoadedPages`, and a form that is always open keeps its input with `useSavedDraft`. A view that must not start with
  stored data uses `useFreshQuery`, never the policy `network-only`.
- **MUST** route every visible text through Lingui macros (`useLingui().t`, `<Trans>`) and translate it to German in
  the `de.po` of its package (`npm run lingui:extract` shows no missing entries).
- **MUST** define routes once in `@lorewyrm/shared` (`createAppRoutes`). The apps only pick the router (browser in
  the web, hash in the Studio) and pass extras like the Studio settings section `agent`.
- **MUST** show texts and values of plugins, the compendium and books through `useMeasures()` from `measures/` in `@lorewyrm/shared`,
  never convert units elsewhere and never save or send a converted value.
- **MUST** keep tab, search, filter, loaded pages and a selected detail in the URL with `useUrlState` from
  `routing/url-state` in `@lorewyrm/shared`, never in component state. Open dialogs, menus and input stay out of it, and so do
  search and filters inside a side tool.
- **MUST** add a new tool of the side panel as one `SideTool` in the registry (`src/packages/shared/src/side-tools/core-side-tools.tsx`),
  never in the shell.
- **MUST** register every new app-wide action and every entity that can be opened as a command with
  `useRegisterAppCommands` (memoized list, `src/packages/shared/src/app-commands/`). The command bar ⌘P and the
  agent read only this registry; never add entities to the bar itself.
- **MUST** declare the `effect` of every app command truthfully: `Change` for everything that writes data. The agent gets
  only `Show` and `Play`. See `docs/14-decision-log/adr-025-steering-the-app-through-its-commands.md`.
- **NEVER** ask for confirmation before deleting: delete at once and offer undo with `useUndoToast` from
  `@lorewyrm/shared`.
- **MUST** announce unsaved input of every editor outside a dialog with `useAnnounceUnsavedInput`, also when it saves by
  itself with a delay. The update of the Studio and the agent wait for it.
- **MUST** list a library of the Studio under `dependencies` only when `main` loads it at runtime. What Vite bundles is a
  `devDependency`.
- **MUST** wrap every mutation in a `use<Name>Mutation` hook returning `{ execute, isProcessing }`.
- **ALWAYS** build string enums with this pattern and compare against the constants:

  ```ts
  export const ButtonVariant = {
    Default: 'default' as ButtonVariant,
    Primary: 'primary' as ButtonVariant,
  };
  export type ButtonVariant = 'default' | 'primary';
  ```

- **NEVER** abbreviate names in styled components (`IconButton`, not `IconBtn`).
- **ALWAYS** use kebab-case file names.
- **MUST** keep every flag and path of an agent CLI in its folder `src/studio/src/main/agents/<id>/`, take the access to
  files and web only from the settings of the agent (`cleanAccess` in `agent-settings.ts`, decided in `main`) and send the
  CLI only the secret of the MCP proxy, never the access token. The smoke tests use the fake CLI in `smoke/fake-agents/`
  (`DM_STUDIO_AGENT_PATH`) and a workspace of their own (`DM_STUDIO_AGENT_WORKSPACE`), never a real CLI or `~/.lorewyrm`.
- **MUST** keep `contextIsolation` on and `nodeIntegration` off in the Studio. The renderer talks to `main` only
  through the typed API in `src/studio/src/preload/`. Tokens stay in the `main` process.
- **MUST** design every UI change (new or changed component, page, layout or styling, in the design system,
  `@lorewyrm/shared`, the web app or the Studio) with the `ui-ux-pro-max` skill, and check the result against its
  guidelines before the commit. Style: modern and clean (Linear, Notion, Raycast), not RPG-like.
- **MUST** build form sections on settings pages from `SettingsSectionBody` and `SettingsSectionFooter`, and a
  danger zone as `SettingsSection` with `tone={SettingsSectionTone.Danger}` and a `SettingRow`.

## Rule system plugins

- See `docs/14-decision-log/adr-005-generic-rule-systems-as-plugins.md`. A system is data plus a bundle, never a branch
  in app code: **NEVER** branch on a system id in pages, handlers or resolvers (an architecture test checks the
  backend).
- **NEVER** import or depend on `@lorewyrm/system-*` outside its own package. Hosts load built bundles only.
- **MUST** keep everything system specific in an entry's `data`. Choices are structured (`pick`, `assign`, `roll`,
  `table`, `budget`), never text.
- **MUST** return only integers from plugin hooks (round in the plugin). No `Date`, no `Math.random`: use
  `host.dice` and `host.random`.
- **NEVER** give a plugin a way to the backend: no network API, GraphQL, Relay or `tooling/` import in `plugin-api` or
  `src/systems/*`. A new network API goes into `plugin-api/src/host/network-apis.ts` and `fixtures/hostile/network-access.js`.
- **MUST** cover every hook a plugin implements with cases in its `golden.json`; they run in every host.
- **MUST** run `node tooling/lorewyrm.ts plugin release <folder>` after raising the version of a plugin in `src/systems/`: it writes the
  character snapshots of the new version to `migrations/fixtures/<version>/`. Add a character for every new part of the state. **NEVER**
  edit the snapshots of a released version; `migrate` has to cope with them.
- Change the schema only additively within a major (a new minor of the API); then run `npm run schema:types`.
- **MUST** raise the version of `src/packages/plugin-api/package.json` when the content of the package changes: major and minor are the
  API version (`HostApiVersions`), everything else is a patch. Helpers that need this repository go into `./testing/repository`, which
  is not published.

## Backend (.NET)

- **MUST** respect the dependency rule: Server → Infrastructure → Application → Domain, never the other way.
- **MUST** give every aggregate a Vogen `…Id` and derive it from `Entity<TId>`.
- **MUST** add a use case as an `ICommand<T>`/`IQuery<T>` with one handler under
  `DmTool.Application/<Aggregate>/Commands|Queries/<UseCase>/`. Resolvers and MCP tools only send the message and
  map the result.
- **MUST** reference `Mediator.SourceGenerator` only in `DmTool.Application`.
- **MUST** register services in the layer that owns them (`AddApplication`, `AddInfrastructure`). `Program.cs`
  only composes.
- **NEVER** throw `DomainException` outside `DmTool.Domain`. Other layers throw a `UseCaseException` such as
  `InvalidInputException`; a rule an aggregate can decide moves into the domain.
- **MUST** add a constructor to `ValidationError` for every new `UseCaseException`: Hot Chocolate matches the exact type.
- **NEVER** return domain entities from the application layer, always map them onto response records (Mapperly).
- **MUST** declare package versions in `src/Directory.Packages.props`, not in the project files.
- **MUST** use NodaTime for dates and times and take the current time from the injected `IClock`.
- **NEVER** use raw BSON filter strings, only the LINQ API of the MongoDB driver.
- **MUST** take the current user only from `ICurrentUser`. Never accept an owner id from the request.
- **MUST** check permissions through `IAuthorizationPolicy` in every handler, or mark a handler that only touches the
  caller's own data with `[AllowWithoutResourceAuthorization("<reason>")]`. Secret fields are `GameMasterSecret<T>`
  and reach a response only through `IAuthorizationPolicy.Reveal`. See
  `docs/14-decision-log/adr-003-authorization-in-the-application-layer.md`.
- **MUST** load a character through `CharacterLoader` and a stat block through `StatblockMigrator` before a use case works with its
  state, so that it has the shape of the current plugin version. Only a migration changes `stateVersion`. See
  `docs/14-decision-log/adr-042-migration-and-cleanup-of-plugin-data.md`.
- **MUST** read the compendium only together with `ICompendiumSourceAccess`, which decides which books are open in a
  campaign. See `docs/14-decision-log/adr-008-book-licenses-per-user-and-campaign.md`.
- **MUST** place every type in its own file.
- **MUST** run `dotnet test src/DmTool.ArchitectureTests` after backend changes. Capture new conventions as a
  test there, not only here.
- **MUST** change data with expand and contract and change the API only additively (see
  `docs/02-architecture.md`, "No breaking changes").
