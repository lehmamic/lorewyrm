# ADR-005: Generic rule systems as plugins

## Context

The tool starts with D&D 2024, but Mausritter, Daggerheart and Shadowrun are planned, and later systems may come from
the community. The prototype branched on the system in pages and in the server (`web/systems/mausritter`,
`server/mausritter.ts`, `ch.mr`), which does not scale. Rules must give the same result on the server (derived stats,
rolls for the agent and MCP) and in the client (instant feedback in the sheet and in character creation), without
writing every rule twice.

Options from the analysis (`regelsystem-modell`, decisions D1–D10):

- A: everything as data (formulas in a small expression language). Too weak for real rules (D&D armor class,
  Shadowrun glitches) and a language of our own to maintain.
- B: one implementation per system in C# and TypeScript. Doubles every rule and every bug.
- C: rules only on the server. Every click in the sheet becomes a round trip; offline reading in the Studio is lost.
- D: data plus a small JavaScript bundle per system that runs in both hosts behind a versioned host API.

The spike (task 10a, PR #22) built option D with Jint on the server and a web worker in the client and measured it:
Jint 0.29 ms per character with a fresh engine per call (cold start about 390 ms), the worker 0.017 ms per
character; limits for time, memory and recursion work in both hosts.

## Decision

We will model a rule system as a plugin: a manifest, a pack of data and a JavaScript bundle `system.js`, run by Jint
on the server and in a web worker in the client, behind a versioned host API.

- **Plugin.** `manifest.json` (system id = `RuleSystemId`, plugin version as semver, host `api` version
  `major.minor`, languages with at least `en` and `de`, license, localized name), `pack.json` (entries plus the
  declarative sheet, workflows and theme) and `system.js`. A theme sets only accent colors and the heading font
  ([ADR-011](adr-011-declarative-plugin-ui.md)). One JSON Schema,
  `src/packages/plugin-api/schema/v1/system-api.schema.json`, defines all of it. The TypeScript types are generated
  from it (`npm run schema:types`, a test fails when they are stale) and the server validates with the same file.
- **Vocabulary.** Entries carry `choices` (`pick`, `assign`, `roll`, `table`, `budget`), `grants` (`entry`, `value`,
  `resource`, `currency`, `choice`), `progression` (steps on a track) and `rolls` (`attack`, `save`, `check`,
  `damage`, `duality`, `roll-under`, `pool`), plus `params.rating` and `capacity` (size and slots with an entry
  filter). A choice is always structured data, never a text such as "choose A or B"; character creation like D&D
  Beyond works on it. Everything system specific lives in `data`, which only the plugin script reads. Fixtures for
  Daggerheart, Mausritter and Shadowrun 6 validate against the core schema without any field of their own.
- **Host API v1.** The plugin calls `definePlugin({ deriveStats, resolveRoll, validateChoices?, advanceCost?,
  migrate? })`; every hook gets the input and a `host` with `entries.get`, `dice.roll`, `random.int`, `localize`,
  `locale` and `apiVersion`. No time, no network, no `Math.random`. The host API is a JavaScript shim
  (`host/shim-v1.js`) over internal primitives (`host/primitives.js`: seeded random number generator, dice, entry
  lookup, integer check), so both hosts run the same code. Several majors run side by side (one shim per major); a
  minor only adds, a plugin for `1.1` is refused by a `1.0` host. The library `@lorewyrm/plugin-api` has the major and
  minor of the API ([ADR-041](adr-041-separate-versions-of-app-api-plugins-and-packs.md),
  [ADR-043](adr-043-publishing-npm-packages.md)); a v2 comes first as the subpath `/v2`. Production hosts ship only shim v1; a test shim v2 proves the side
  by side. API 1.2 adds the optional hooks `describeRolls` (rolls as resolved expressions such as `1d20+7` or
  `DC 15 DEX`, for GraphQL and MCP) and `difficulty` (encounter rating; the host passes the data of each opponent's
  compendium entry, so the plugin needs no compendium access). API 1.4 adds the optional hooks `readStatblock` and
  `describeStatblock` and the pack field `statblock` (ADR-014). API 1.5 adds the optional pack field `loot`, the
  compendium types an NPC can carry (ADR-017). API 1.6 adds the entry filter `anyTags`, the text fields and the preview of a workflow (ADR-011) and the compendium entries of a character (ADR-019). API 1.7 adds the play values of a character, rests and the playable sheet (ADR-022). API 1.8 adds the optional pack field `initiative` (ADR-023). API 1.9 adds the description of options, the ability widget and the attribution of a pack (ADR-011). API 1.10 adds the print layout of the sheet and localized derived texts (ADR-026). API 1.11 adds the optional pack field `rarity` (ADR-036). API 1.12 adds the optional pack field `entryViews` (ADR-046). API 1.13 adds the optional pack field `facets` (ADR-040). API 1.14 adds the optional hook `migrateStatblock` (ADR-042). API 1.15 adds the optional `published` of a book source (ADR-040). API 1.16 adds the optional `circumstance` of a roll description, why a roll is favorable, unfavorable or impossible, and the optional `initiative.roll` of a pack, the roll of a character that decides its initiative (ADR-023). API 1.17 adds the optional `replaces` of an entry (ADR-042).
- **Integer results.** A result may contain only integers. `__dispatch` checks every number and fails with
  `NON_INTEGER_RESULT: <path>`, so Jint and V8 never differ by float formatting. Plugins round themselves (Shadowrun
  essence is kept in hundredths).
- **Bundles.** *Superseded by [ADR-039](adr-039-plugins-and-content-packs-outside-the-app.md), once built: production
  plugins live in one repository per system and no longer in `src/systems`, and get the contract
  `@lorewyrm/plugin-api` from npm.*
  Our own plugins are workspace packages `src/systems/<id>` (`@lorewyrm/system-<id>`), written in
  TypeScript against `@lorewyrm/plugin-api` and built with esbuild into a classic script (`npm run build:systems`,
  `lorewyrm plugin build` of `@lorewyrm/cli`, which also validates manifest, pack and golden cases). No package depends on a
  plugin package. Server and client load only built bundles from the registry, our own plugins included, so they go
  the same way community plugins will.
- **Registry and updates.** *Changed by [ADR-039](adr-039-plugins-and-content-packs-outside-the-app.md): plugins also arrive through
  `POST /admin/packages`. Changed once built: the version also depends on the client, and
  replaced versions are deleted ([ADR-041](adr-041-separate-versions-of-app-api-plugins-and-packs.md)); an update migrates
  the characters ([ADR-042](adr-042-migration-and-cleanup-of-plugin-data.md)).*
  The server installs bundles into the collection `rulePlugins` (one document per
  `<systemId>@<version>`) through `InstallRulePluginCommand`, which the upload sends after its checks. At start
  `InstallBundledRulePluginsCommand` installs the bundles the server ships. A campaign pins the plugin major of its system. Patch and minor updates are picked up
  automatically (highest installed version within the major); a new major needs `confirmRuleSystemUpgrade` per
  campaign. A big new edition is a new system id instead. Versions `0.x` count as major line 1, so the step from
  `0.x` to `1.0` is automatic. A new campaign, and a campaign that changes its system, pins the latest installed
  major. Installing needs the realm role `administrator` or `package-publisher`. The start needs no user, because its command takes no
  content and reads only the bundles of the server.
- **Server engine.** No engine pool: a fresh Jint engine per call keeps calls free of shared state and costs 0.29 ms.
  The prepared scripts are cached in a bounded LRU (64 plugin versions) and warmed up at start, which takes the cold
  start out of the first request. We revisit pooling only if bulk derivation of more than about 1000 characters per
  request becomes a use case.
- **Client worker.** `@lorewyrm/plugin-host-worker` runs the plugins in a module web worker that removes every global
  except the ECMAScript built-ins (see "What a plugin can reach"), and stops a hanging plugin by terminating the worker. Entries of the plugin pack are a
  snapshot in the worker. Entries outside the pack (the compendium of task 10b) are loaded lazily: in strict mode the
  worker records every unknown id, the adapter asks the `RuleEntrySource` of the call on the main thread and retries, at
  most eight rounds (see [ADR-019](adr-019-compendium-entries-in-rule-plugins.md)). A synchronous lookup across threads would need `SharedArrayBuffer` and cross-origin isolation, which the
  BFF and the Studio do not have.
- **Studio CSP.** The renderer CSP stays without `'unsafe-eval'`. Plugins are evaluated only inside the worker, which
  is loaded from the app files and does not inherit the renderer's policy; `npm run smoke` runs every bundle in the
  built worker of the hidden Studio and of the web app. Until task "Plugin SDK, CLI and community install" only our
  own plugins run; that task brings QuickJS-WASM and isolation per plugin for foreign code.
- **Frontend ports.** `@lorewyrm/shared` defines the ports `PluginHost` and `Platform` (storage, files,
  notifications; the token stays in the BFF cookie and the Studio `main` process behind `FetchGraphQL`). The
  composition roots (`src/web`, `src/studio/src/renderer`) pass the adapters to `AppRoot`. dependency-cruiser checks
  the rules in CI (`npm run deps`): `plugin-api` and plugins without React, GraphQL, Relay, network modules, `tooling/` or app code; `shared` without
  Electron or host implementations; design system without Relay; only the composition roots import the worker
  adapter; nobody imports a plugin.
- **Contract tests.** Every plugin has a golden suite (`golden.json`); CI runs every bundle against every host build:
  the script host and the worker runtime in `npm test`, Jint in `dotnet test`, the built worker in `npm run smoke`.
  `@lorewyrm/plugin-api/testing` gives plugin authors the same suite, a fake host with seed and an in-memory pack.
- **Architecture rules.** Jint only in `DmTool.Infrastructure.RuleEngine`; the plugin model, versions, compatibility
  and use cases live in Domain and Application; no code branches on a system id.

### What a plugin can reach

Checked on 2026-12-22, because of the suspicion that plugins know the GraphQL schema and call the backend.

- **GraphQL types: none.** The plugin types come from the JSON Schema. `plugin-api` and `src/systems/*` import no GraphQL
  and no Relay; `npm run deps` keeps it so.
- **Web worker: no network, after a fix.** The old block list only shadowed names on `globalThis`. A plugin could still
  call `WorkerGlobalScope.prototype.fetch` or `import()`, and newer APIs such as `WebTransport` were not on the list. No
  plugin of ours did. `lock-worker-scope.ts` now walks the whole prototype chain and removes every global that is not an
  ECMAScript built-in, so a new browser API is blocked without a change here. `Function`, `eval` and the function
  constructors throw, and the script host refuses a script with `import()`. The worker does not start when a known
  network API is still reachable.
- **Jint: no network.** The engine has no CLR access, no web APIs and no module loading. The only host function is the
  entry lookup by id.
- **The way that stays, on purpose.** `host.entries.get(id)` can make the client load a compendium entry through the
  `RuleEntrySource` on the main thread. The plugin picks only the id, never the query, URL or headers.
- **Limits.** Plugins share one worker and could disturb each other. The check for `import()` works on the text, so a
  string such as `"import ("` is refused too. A worker per plugin, a CSP and QuickJS-WASM belong to the task "Plugin SDK,
  CLI and community install".
- **Tests.** The hostile plugin `fixtures/hostile/network-access.js` runs in the built worker (CI and smoke) and in Jint;
  `tooling/plugin-sandbox.test.ts` scans the sources for network APIs.

## Status

Accepted

## Consequences

- *Superseded by [ADR-039](adr-039-plugins-and-content-packs-outside-the-app.md), once built: a new system is a
  repository of its own and needs no app release.*
  A new system is a package under `src/systems` with data, a small script and golden cases; no page and no handler
  changes. The prototype's system branches are not carried over.
- The schema is the contract: a change to the core vocabulary is a minor (additive) or a new major. The `data` field
  keeps system details out of the core.
- Two JavaScript engines must agree. The golden suites in both hosts and the integer rule catch differences; the
  shims and primitives are shared code.
- The server and the deploy need the built bundles (`npm run build:systems` before `dotnet test` and `aspire
  deploy`); the tests fail with a clear message when they are missing.
- A plugin document holds its pack; MongoDB's 16 MB limit is fine for rules, the compendium gets its own collection in
  task 10b.
- Without per-plugin isolation, a plugin could still use the full JavaScript language inside the worker and inside
  Jint; time, memory and recursion are limited, the network is not reachable (see "What a plugin can reach"). Foreign plugins wait for
  QuickJS-WASM.
