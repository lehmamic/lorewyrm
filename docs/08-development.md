# Development

## Set up

You need Node 24, the .NET 10 SDK, Docker and the Aspire CLI 17 or newer.

```bash
npm install
npm run plugins:fetch
npx playwright install --only-shell chromium
dotnet user-secrets set "Parameters:web-client-secret" <secret> --project src/DmTool.AppHost
git config blame.ignoreRevsFile .git-blame-ignore-revs
```

The secret is the key `local` of `terraform output -json web_client_secrets` in `infrastructure/`. Do not use `aspire secret set`: it writes to a place
this AppHost does not read, and logs the value.

## Run

| Command | What it starts |
|---|---|
| `aspire run` in `src/` | MongoDB, Mailpit (http://localhost:8025), server and web app (http://localhost:5173) |
| `npm run dev:web`, `npm run dev:studio` | Only the web app or the Studio |
| `npm run showcase` | Tokens and components of the design system on http://localhost:6006 |
| `npm run build --workspace=@lorewyrm/plugin-preview` | Builds the page of `lorewyrm plugin preview`, which `node tooling/lorewyrm.ts plugin preview` serves |
| `node tooling/verify/verify.ts --help` | An isolated app of this checkout that a script or an agent can drive, see its [README](../tooling/verify/README.md) |
| `npm run import:seed` | Fills the running local server with sample content |

The service worker of the web app exists only in a build. The dev server has none.

Two optional settings of the local server, set with `dotnet user-secrets set <key> <value> --project src/DmTool.AppHost`:

- `Compendium:PackPath`: folder whose content packs are imported at start. The books stay closed until they are
  [assigned and unlocked](03-content-packs.md#6-assign-and-unlock-the-books).
- `RulePlugins:PreferPrereleases` = `true`: lets campaigns use prereleases of plugins, for `lorewyrm plugin dev --target local`. Works only in the
  environment Development.

## Rule plugins

The app ships no rule plugin. `rule-plugins.json` pins a release of each plugin that tests and the local app use, today only
[`dnd-2024`](https://github.com/lehmamic/lorewyrm.plugins.dnd2024).

- `npm run plugins:fetch` downloads the pinned releases, checks their SHA-256 and unpacks them to `src/systems/<id>/`. When they are there already, it
  downloads nothing.
- `npm test`, `npm run smoke` and `verify.ts launch` fetch by themselves. `aspire run` stops and names the command when a pinned release is missing,
  and `dotnet test` fails. No build of the server is needed after a fetch, only a restart.
- To raise a pin, change `version` and `sha256` in `rule-plugins.json`. The checksum is the one of the zip of the GitHub release.
- `node tooling/fetch-plugins.ts --newest` compares the pins with the newest releases on GitHub and prints both values for a pin that is behind. CI
  shows that as a warning at `rule-plugins.json` and never fails for it. Raise the pin then: an old plugin shows an old theme in the pictures of a
  pull request.

## Check

| Command | What it checks |
|---|---|
| `npm run check` | Types, lint, dependency rules, format, translations, file names, links in the docs, the decision log, that no plugin is shipped, that CI tests every workspace and that the compatibility job keeps the plugins of production |
| `npm test` | All tests in TypeScript. One workspace: `npm test --workspace=@lorewyrm/shared` |
| `npm run build:systems` | Builds the fixture plugins and checks them. `dotnet test` needs them, the fetched plugins and `npm run relay` first |
| `dotnet test src/DmTool.slnx` | All tests in .NET. The integration tests need Docker |
| `npm run build`, then `npm run smoke` | The built packages without a backend: the rule plugins in the built worker, a printed character sheet and the report of `lorewyrm inspect` |
| `npm run packages:check` | Whether the npm packages need a new version |

Pull requests run all of them in `.github/workflows/build.yml` (one that changes only `docs/` runs just `repository:check`, in `docs.yml`), except the smoke tests of the Studio and of the inspect report. Those of the web app
run in the compatibility job.

The job **Compatibility with the plugins in production** reads the plugin versions from `GET /api/plugin-host` of production, fetches those releases
and runs their golden cases on Jint, in the worker runtime and in the built worker of the web app. When production cannot be reached, it takes the
pinned versions and shows a warning. It is the only check that asks production.

`npm run lint:fix` and `npm run format` repair what can be repaired. The package `typescript` is only for ESLint and the editor, the type check runs
TypeScript 7. So never call a bare `tsc`.

## Regenerate

A test or check fails when one of these is stale.

| After a change of | Run |
|---|---|
| A visible text | `npm run lingui:extract`, then translate `de.po` |
| The GraphQL API | `npm run schema:export` |
| The JSON Schema of the plugin API | `npm run schema:types` |
| A GraphQL fragment or query | `npm run relay` (`dev`, `build`, `typecheck` and `test` do it themselves) |
| The logo | `npm run build:brand` |
| The pin of `dnd-2024`, when `HighestLevelTests` fails | Copy src/test/level-20-characters.snap.json of [lorewyrm.plugins.dnd2024](https://github.com/lehmamic/lorewyrm.plugins.dnd2024) at the tag of that release to `src/DmTool.IntegrationTests/RulePlugins/level-20-characters.json` |

## Compare links

Word forms of a content pack or plugin must not add false links to articles, notes and books. `links:compare` reads built `pack.json` files and
folders of texts (`.md` files and every string of `.json` files), links them once without and once with the word forms, as the app links Markdown,
and lists what is new, gone and changed. `--compare languages` shows instead what the names of the other languages add to texts in the language
`--locale`, such as a word that is a name in one language and common in the other. Such a word belongs into `falseFriends` in
`src/packages/shared/src/links/link-stop-words.ts`. Moved means that another word of the same text now links to the same entry, because only the first mention
links. `--quiet` prints only the counts. Its only targets are the entries of the packs, not articles, characters or stat blocks.

```sh
npm run links:compare -- --locale de src/systems/dnd-2024/dist/compendium/dnd-2024-srd/pack.json ~/exported-articles
```

## Smoke tests

They check the built packages without a backend and without a window: every rule plugin with its golden cases in the built worker of the web app and of
the Studio under its CSP, the character sheet of a fixture plugin printed by the built web app in Chromium on A4 and Letter, in English and German, and
the report of `lorewyrm inspect`. `SMOKE_WEB_PORT` overrides the port.

## Journeys

Everything else is proven against the real app by the journeys of the skill `verify`, see [its map](../.claude/skills/verify/features/README.md).
The [verify tool](../tooling/verify/README.md) drives them, and `.claude/skills/verify/SKILL.md` says which ones a change needs.

- A new route is one `page` line in [open-every-page](../.claude/skills/verify/features/open-every-page.md), a print view a `goto` and a `paper`
  line. A test of `@lorewyrm/shared` fails without it.
- The agent in the Studio is the fake CLI in `tooling/verify/fake-agents/`.

## Publish the npm packages

`@lorewyrm/plugin-api` and `@lorewyrm/cli` are published by the workflow `publish-packages.yml` after every deploy of `main`, each version once.
Never publish or tag by hand.

- Raise the version in `package.json` when the built content changes. The README belongs to it, and for the CLI also `browser-sign-in` and `markdown-headings`.
- The CLI allows the plugin API by a range. A new major of the API needs a new range.
- The CLI holds the built page of `plugin preview`, so a change of the character sheet, of what it uses of the design system or of the libraries in
  it needs a new version of the CLI. A new text elsewhere in the app does not: the build keeps only the messages of the page.
- The build of the page writes `THIRD-PARTY-NOTICES.md` and fails for a package whose license is not on the list in
  `tooling/third-party-notices.ts`: MIT, ISC, BSD-2-Clause, BSD-3-Clause, 0BSD, Apache-2.0 and OFL-1.1.
- Started by hand, the workflow publishes a preview with the npm tag `next`.

## Skills in the Studio

The Studio ships skills for its agents from `src/studio/skills/`.

- **Own ones** (`autor`, `dungeon-master`, `charakter`, `lektor`, `chronist`, `uebersetzer`): edit them with the skill `skill-creator`. Each is one
  self-contained `SKILL.md`, because an agent without files cannot open a second one.
- **What holds for all of them** stands once: how to work in `src/studio/src/main/agents/agent-instructions.ts`, how to write in `style-rules.ts` next
  to it. There `styleCheck` is the pass over every text before the agent shows or saves it. A skill says only what is special about it.
- **Evals:** after a change of a skill or of these rules run `node tooling/skill-evals/run.ts` (`--help` shows the options) against the app that
  `node tooling/verify/verify.ts launch` starts. It asks a real Claude Code with your account, so CI does not run it. `triggers` checks which
  skill a request calls, `--checkout <folder>` takes the skills and rules of another checkout as the baseline.
- **Evals of the style:** `writing` has new texts and chat answers in German and English. A script counts the clear habits of machine text in them, such
  as dashes, the judge finds the rest, and the end shows both per 1000 words for each language. After a change of `style-rules.ts` compare these
  numbers with the state before: run it with `--repeat 4`, once with `--checkout`.
- **Evals of translations:** a case with `translated` reads the articles again after the run. A script checks that the source and everything without a
  language stayed, and that values, links and the form of the text are the same in both languages.
- **Those of others** (in `skills-lock.json`): never edit them. Update them with `npm run skills:update` and read the diff.
- **A new one of others:** in `src/studio/skills/` run
  `npx --no-workspaces skills@<version of the script> add <source> --skill <name> -a codex -y` and add its license to `THIRD-PARTY-NOTICES.md`.
