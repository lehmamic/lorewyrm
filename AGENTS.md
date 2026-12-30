# DM Tool

Tool for game masters running tabletop RPG campaigns. The product is called Lorewyrm. Monorepo with npm workspaces and a .NET solution.
**All agent instructions live in this file.**

Read the page before you work on its topic:

| Topic | Page |
|---|---|
| Structure of the system | `docs/02-architecture.md` |
| Commands, local setup, checks, smoke tests, journeys, npm packages, Studio skills | `docs/08-development.md` |
| Content packs and upload | `docs/03-content-packs.md` |
| Import of a wiki or prototype campaigns | `docs/04-import.md` |
| Release of the Studio | `docs/05-studio-release.md` |
| Deployment, Keycloak, MongoDB Atlas | `docs/07-deployment.md`, `infrastructure/README.md` |
| Rule plugins | `src/packages/cli/README.md`, `src/packages/plugin-api/README.md` |
| Design system | `src/packages/design-system/README.md` |
| Commands of the app, routes, undo | `src/packages/shared/README.md` |
| Decisions | `docs/14-decision-log/index.md` |

## Rules are code

- **MUST** enforce every new rule and every correction by code in this repository, so that it is checked the same way every time. **NEVER** answer a
  correction only with a sentence in this file.
- Take the first mechanism that can express it:
  1. Types, so that the mistake does not compile.
  2. A lint rule in `eslint.config.js`, an own one in `tooling/eslint/`, or a dependency rule in `.dependency-cruiser.cjs`.
  3. An architecture test in `src/DmTool.ArchitectureTests/`.
  4. A test next to the code, or a check in `tooling/check-repository.ts` for files and docs.
- **MUST** prove that the check fails on a violation. Its message says what to do instead.
- Only when no mechanism can decide it, because it needs judgment, it becomes a rule here. Say in the pull request why.
- When a rule here can be checked by code, write the check and delete the rule.
- Every check runs in CI on each pull request that changes more than `docs/`, except the smoke tests of the Studio and of the inspect report. Locally run the one you need while you
  work (`docs/08-development.md`), not all of them before each commit.
- **NEVER** switch a check off or add to a list of exceptions to get a change through. Fix the code or ask.
- **NEVER** use a throwaway script to check, generate or migrate something in this repository. Extend `tooling/` or a test, with a test of its own.

## Projects

| Path | Content |
|---|---|
| `src/packages/design-system/` | Tokens, components, theme. No domain logic, texts only through props |
| `src/packages/shared/` | Pages and domain components for web app and Studio, Relay, i18n, ports (`PluginHost`, `Platform`) |
| `src/packages/plugin-api/` | Contract for rule plugins, on npm |
| `src/packages/cli/` | `lorewyrm` CLI, on npm. Knows no rule system and no rule of this repository |
| `src/packages/browser-sign-in/` | Sign-in through the browser, bundled into the CLI and the Studio |
| `src/packages/markdown-headings/` | Slugs of the headings in book texts, for the reader and the CLI |
| `src/packages/plugin-host-worker/` | Web worker that runs plugins |
| `src/packages/plugin-preview/` | Page of `lorewyrm plugin preview`: only the character sheet, built into the CLI package |
| `src/systems/<id>/` | Fetched releases of rule plugins, not in git. Versions in `rule-plugins.json` |
| `src/web/`, `src/studio/` | Thin shells around `@lorewyrm/shared`: routing, sign-in and, in the Studio (Electron), the local agents |
| `src/DmTool.Domain/` | Aggregates, ids, rules |
| `src/DmTool.Application/` | Use cases, ports, responses |
| `src/DmTool.Infrastructure/` | MongoDB, mail, rule engine |
| `src/DmTool.Server/` | GraphQL, MCP, sign-in, composition root |
| `src/DmTool.AppHost/` | .NET Aspire: local start and deployment |
| `src/DmTool.Testing/` | Fakers and test helpers |
| `seed/` | Invented sample content |
| `tooling/`, `smoke/` | Scripts and checks, smoke tests of the built packages |
| `prototype/` | Throwaway prototype with rules of its own. Do not copy code from there |

## Content

- **NEVER** put content of a book or a private world into this repository. Sample content is invented.
- Write code, documentation and commit messages in English.
- A comment is one short line, only where the code would otherwise look like a mistake.
- When a feature changes, change its file in `.claude/skills/verify/features/` too.
- `docs/02-architecture.md` holds only what shapes the system across features. **NEVER** describe a feature, its routes, fields or classes there.

## Decision log

- **NEVER** write an ADR on your own initiative. When a decision seems to need one, ask the user once. Write it with the skill
  `007-architecture:adr` after the user confirmed the decision (`Accepted`) or wants to propose it (`Proposed`).
- An ADR is only for a decision that shapes the structure of the system, affects several parts of it, had real alternatives and is expensive to
  reverse. Conventions, features, fields, versions and tool settings do not belong there.
- **NEVER** edit an accepted ADR. A new decision gets a new record, and the old one only the status `Superseded by ADR-NNN`. Numbers are never used
  again.

## Frontend

- **MUST** put reusable components into the design system, and pages and domain components into `@lorewyrm/shared`. Look for a component in the design
  system before you write one.
- **MUST** design every UI change with the skill `ui-ux-pro-max` and check the result against its guidelines. Style: modern and clean (Linear,
  Notion, Raycast), not RPG-like. Dark mode first.
- **MUST** build pages on `Page` or `WorkspaceLayout`, and settings from the `SettingsSection` components. **NEVER** hide sideways overflow, fix the
  element that is too wide.
- Keep a fragment with the component that renders it. A list that loads more pages also calls `useRefreshLoadedPages`, a form that is always open keeps
  its input with `useSavedDraft`.
- A mutation hook returns only `{ execute, isProcessing }`.
- **MUST** route every visible text through Lingui and translate it to German.
- **MUST** show texts and values of plugins, the compendium and books through `useMeasures()`. **NEVER** save or send a converted value.
- **MUST** keep tab, search, filter, loaded pages and a selected detail in the URL with `useUrlState`. Dialogs, menus, input and side tools stay out of it.
- **MUST** register an action of the app or an entity that can be opened with `useRegisterAppCommands`, and a side tool in
  `src/packages/shared/src/side-tools/core-side-tools.tsx`, one that only the Studio has through `sideTools` of `AppRoot`.
- **MUST** declare the `effect` of a command truthfully: `Change` for everything that writes data. The agent gets every other command.
- **NEVER** ask before deleting. Delete at once and offer undo with `useUndoToast`.
- **MUST** announce unsaved input of an editor outside a dialog with `useAnnounceUnsavedInput`. The update of the Studio and the agent wait for it.
- Compare string enums with their constants, js-joda values with `equals`.

## Studio

- Keep everything about an agent CLI in its folder `src/studio/src/main/agents/<id>/`.
- **MUST** decide the access of an agent to files and web in `main`, from its settings only. A CLI gets the secret of the MCP proxy, never the access token.
- Tokens stay in `main`. The renderer talks to it only through the typed API in `src/studio/src/preload/`.
- Tests never start a real agent CLI and never touch `~/.lorewyrm`.

## Rule plugins

- Everything about one rule system is in its plugin, as data and a bundle. **NEVER** branch on a system id in the app.
- The app ships no plugin. `dnd-2024` has a repository of its own, `lehmamic/lorewyrm.plugins.dnd2024`. Before the first local start or `dotnet test`
  run `npm run plugins:fetch`.
- Choices are structured (`pick`, `assign`, `roll`, `table`, `budget`), never text. Hooks return integers.
- **NEVER** give a plugin a way to the network or the backend. A new network API of the browser goes into
  `src/packages/plugin-api/src/host/network-apis.ts` and the hostile fixture `network-access.js`.
- After raising the version of a fixture plugin run `node tooling/lorewyrm.ts plugin release <folder>`, with a character for every new
  part of the state.
- Change the schema of the plugin API only additively within a major. Major and minor of the package are the API version, everything else is a patch.

## Backend

- A resolver or MCP tool sends one message and maps the result. Rules that an aggregate can decide belong into the domain.
- Register services in the layer that owns them. `Program.cs` only composes.
- Type ids in GraphQL with the Vogen id, and load references to other nodes through a DataLoader.
- **NEVER** accept an owner id from the request. The user comes from `ICurrentUser`.
- **MUST** change data with expand and contract and the API only additively, see `docs/02-architecture.md`, "No breaking changes".
