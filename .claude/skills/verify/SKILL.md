---
name: verify
description: Drives the real Lorewyrm app (DM Tool) to prove that a change works, in the web app, in the Electron Studio, over MCP and over the GraphQL and HTTP API - starts an isolated server, MongoDB, mail and sign-in from this checkout, clicks through a feature as game master, player or administrator, calls the same server like an agent, opens every page in every width, and keeps screenshots, transcripts and answers as evidence. Use after a change to the web app, the Studio, its agent tool, @lorewyrm/shared, the design system, the server, GraphQL, MCP tools, permissions, mail, package upload or a rule plugin, when asked to verify, smoke test, run, start, try, screenshot or demo the app, and before you say that a feature works.
---

# Verify Lorewyrm

One command line, `tooling/verify/verify.ts`, starts a complete app that belongs to this checkout only, and drives it the way people and
agents do. Run everything from
the root of the repository. In a fresh clone or worktree run `setup` first: it installs the npm packages and the headless Chromium,
fetches the rule plugins and says what else is missing (Docker, the .NET 10 SDK, the Aspire CLI 17 or newer). On Linux without a desktop
see also [The Studio](#the-studio).

**Use it, do not write your own.** Every click, look, wait and check has a step. When one is missing, add it to `tooling/verify/steps.ts`
with a test, so that the next agent has it too.

```sh
node tooling/verify/verify.ts launch                    # about 30 seconds
node tooling/verify/verify.ts doctor
node tooling/verify/verify.ts journey create-campaign   # a feature of the map, in the web app
node tooling/verify/verify.ts journey create-campaign --on studio
node tooling/verify/verify.ts do signin 'click link /^The Dimming Lamps/' settle info
node tooling/verify/verify.ts do 'mcp list_campaigns' 'graphql { myCampaigns { name } }' --as player
node tooling/verify/verify.ts cleanup
```

**Start with the map:** [`features/README.md`](features/README.md) says how to reach and prove each feature. Run the journeys that
your change touches ([Which journeys to run](#which-journeys-to-run)), then drive what is new in your change with `drive`.

## What to drive

One server, four ways in. Prove a change on every one that it reaches.

| Way in | How | Drive it after a change in |
|---|---|---|
| Web app | the default | `src/web`, `src/packages` |
| Studio | `--on studio` for `do`, `drive` and `journey` | `src/studio`, and `src/packages` when the shell, sign-in, links or files are involved |
| MCP | steps `tools`, `mcp`; `agent` for the one inside the Studio | `Mcp/`, or a use case that a tool uses too |
| GraphQL, HTTP | steps `graphql`, `http` | the server, permissions, package upload |

- A handler is shared by all of them. When you change who may do something, show it in the app **and** with `refused` over MCP or GraphQL.

## Which journeys to run

From the diff to the journeys:

1. List the changed files: `git diff --stat main...HEAD`, and `git status` for what is not committed.
2. Name the pages and the ways of a user that each file reaches. A page in `src/packages/shared/src/pages/` has its route in
   `routing/create-app-routes.tsx`. A handler, resolver or MCP tool is reached by the pages and tools that call it.
3. For shared code (a component, a hook, a use case, an entity, the domain) search for its callers and follow them until you are at pages and
   tools.
4. Read the index of the map and take every journey that uses one of these pages or ways. When in doubt, take it.
5. Run them on one launch, in the order of the index, together with those in the column "Needs". A change that reaches the Studio runs again
   with `--on studio` on a launch of its own, see [What to drive](#what-to-drive).

After a change in the shell (`src/packages/shared/src/shell/`), the routing (`src/packages/shared/src/routing/`), the design system
(`src/packages/design-system/`) or the plugin API (`src/packages/plugin-api/`) the callers are everywhere. Then run this fixed set, in this
order, and add what step 4 finds:

```sh
node tooling/verify/verify.ts launch
node tooling/verify/verify.ts journey create-character
node tooling/verify/verify.ts journey create-campaign
node tooling/verify/verify.ts journey run-session
node tooling/verify/verify.ts journey use-tools-beside-the-page
node tooling/verify/verify.ts journey open-every-page
node tooling/verify/verify.ts cleanup
```

Then run the whole block a second time, with `--on studio` behind each `journey`.

After a visible change to the character sheet or the workflows also run `plugin-displays`: it proves the theme of D&D there, see [Evidence](#evidence).

`open-every-page` needs `create-character`. A new route needs its `page` line there: `create-app-routes.test.tsx`, part of `npm test`,
fails without it. A new feature needs its journey in the map.

After a change in the plugin API, the plugin worker (`src/packages/plugin-host-worker/`), a fixture plugin, `rule-plugins.json` or `lorewyrm inspect`
also run `npm run build` and `npm run smoke`: the golden cases of every plugin in the built worker of the web app and the Studio, and the report
of `inspect`. It needs no launch. It also prints a full character sheet, so run it after a change in
`src/packages/shared/src/print/sheet/` too.

## The command line

| | |
|---|---|
| Instance | `setup`, `launch`, `doctor`, `rebuild-web`, `rebuild-studio`, `rebuild-server`, `logs`, `traces`, `cleanup` |
| Drive | `do` (single steps), `drive` (steps from stdin), `journey` (a feature of the map) |
| Other clients | `token` |

- `--help` gives the overview, `<command> --help` arguments and examples, `help steps` the steps. Read them there, not in the source.
- `--json` prints one JSON object with `ok` on stdout for every command. Progress goes to stderr.
- `--dry-run` says what would happen and changes nothing: for `setup`, `rebuild-server`, `cleanup`, and for `do`, `drive` and `journey`,
  where it reads the steps without an instance.
- An error ends with `→` and what to do (`next` in JSON). Do that before you try something else. Exit 1 is a failure, 2 a wrong call.

## Launch

`launch` fetches the pinned rule plugins, builds the fixture plugins and the web app, lets .NET Aspire start `src/DmTool.AppHost` with the
server, MongoDB, Mailpit and the web app on free ports, waits until it is usable, imports the invented sample content from `seed/` as the game master and opens the sign-in page. It prints `Ready: <url>`. When a step
fails, it stops everything again and names the log.

| Part | Real or stand-in |
|---|---|
| Web app | The production build, served by `vite preview`, which passes API calls to the server |
| Studio | The production build in Electron with a hidden window (on Linux a visible one), started by the first drive with `--on studio` |
| Server | `DmTool.Server` unchanged, environment Development |
| MongoDB, Mailpit | Containers of this instance, empty at the start, gone after `cleanup` |
| Compendium | The SRD of the pinned D&D plugin, as in production, and the two sample packs in `src/packages/plugin-api/fixtures/content-packs/` |
| Sign-in | A local OIDC issuer instead of Keycloak. The real code flow, cookie and token checks run against it |

After a change, data and sign-in stay:

- `rebuild-web` for `src/web` and `src/packages`, about two seconds.
- `rebuild-studio` for `src/studio` and `src/packages`, when you use `--on studio`. It closes the Studio, the next drive opens it again.
- `rebuild-server` for the .NET projects and the rule plugins, about 15 seconds. When the build fails, the server stays stopped.
- `cleanup` and `launch` for a change in `tooling/verify/`, or for empty data.

**Isolation.** Every checkout has its own instance, so worktrees run side by side. One checkout has one instance: `launch` refuses a
second one. The AppHost is the one that `aspire run` uses, with other ports, no kept data and another sign-in. Never drive the app of the user (`aspire run`, http://localhost:5173, realm `lorewyrm-local`), it holds their data.

## Doctor

`doctor` changes nothing and exits with 1 when a check fails: the resources of Aspire, health, sign-in, seed, and whether the
running build is older than the code. Run it first when anything looks off. It also prints the addresses of the web app, server,
Mailpit, MongoDB and the dashboard of Aspire.

## Drive

The window stays open between calls, one for each person and each of web app and Studio, so you can look and go on. `do` runs single steps to find your way, each step
one argument in single quotes. `drive` takes them from stdin, one per line, for a proof.

```sh
node tooling/verify/verify.ts do 'click in navigation "Campaign modes" link "Plan"' settle 'aria main'
node tooling/verify/verify.ts drive my-change --as gm <<'STEPS'
signin
click link /^The Dimming Lamps/
see h1 "The Dimming Lamps"
aria main
shot overview
STEPS
```

`my-change` names the folder of the evidence; `do` writes to `scratch` unless you pass `--feature my-change`. All steps are read before the
first one runs, so a typo changes nothing. People for `--as`: `gm` (Greta Gamemaster, owns the sample content, default),
`player` (Paul Player, member of nothing yet) and `admin` (Ada Admin, realm role `administrator`).

### Steps

`help steps` lists all of them with the way to name an element. Those you need most:

```
signin                                              goto /characters
click in navigation "Campaign modes" link "Plan"    fill textbox "Name" "Thalmere"
see h1 "The Dimming Lamps"                          text region "I lead" /Sunken Crown/
aria main                                           shot overview
```

For whole pages and the network: `page <path>` opens a page and checks heading, errors and every width, `paper` checks a print view,
`offline` and `online` cut the connection of the window and give it back.

An element is `[in <role> <name>]… [first|last] <role> [<name>]`. A role is an ARIA role, `h1` to `h6`, or `text`, which finds only
what can be seen. A name is `"part of the name"`, `="the exact name"` or `/a regular expression/`. Find them with `aria`.

To debug: `info` says where you are, `network` and `console` print what happened since you last asked (call `network` before and after a
click), `eval` reads a value, `trace start` and `trace stop <name>` record everything with timing. `logs server` shows the server, and `traces` what it
did for each request, with every query to MongoDB: use it when something is slow or loads too much.

- Wait with `see` for the new page before `aria`, `shot` or `gone`. A click returns before the page has changed. `settle` is for looking
  around; a proof names what it waits for.
- After opening the page of a character, `settle` before you open `Actions for <name>`: the header is replaced once the rule system has
  loaded, which closes an open menu.
- In `fill`, `upload`, `text` and `value` the last part is always the value: `text status "Saved"` looks at the only status.
- When a name matches several elements the step fails and lists them. Narrow it with `in`, `=` or a regular expression, take `first` only
  when any of them is right, and `last` for the later of two that nothing else tells apart.
- A drive fails (exit 1) at the first step that fails, and also when the page logs an error although every step passed. When you caused
  the error on purpose, such as a request without a connection, `expect-error` takes it off.

### Calls to the server

What the page shows is not proof that it was stored, and agents never see the page. These steps go to the server as the person of `--as`,
need no window, and stand next to clicks in the same drive:

```sh
node tooling/verify/verify.ts drive my-change <<'STEPS'
mcp list_campaigns
keep campaign "The Dimming Lamps" id
mcp list_articles {"campaignId":"<campaign>"}
answer "The wax cellar"
graphql { myCampaigns { name articles { name status } } }
STEPS
node tooling/verify/verify.ts drive my-change --as player <<'STEPS'
refused "Not found" mcp get_campaign {"campaignId":"<campaign>"}
refused "403" http POST /admin/packages?dryRun=true @src/packages/plugin-api/fixtures/content-packs/mausritter-sample
STEPS
```

- `cli upload <folder|zip> [--dry-run]` runs the real `lorewyrm` command against the instance, as the package publisher whoever `--as` is.
  An exit code other than 0 counts as a refusal.
- `tools` lists the MCP tools, `tools <name>` shows the input of one. `src/schema.graphql` lists the fields of GraphQL.
- A call fails when the server refuses it. To prove a refusal, write `refused "<part of the message>" <call>`: another reason fails, so a typo
  does not pass for a missing right.
- `answer` and `lacks` check the last answer. `keep` stores a value of it as `<name>`, for all people and calls with the same feature name.
- A mutation has to select `errors { ... on Error { message } }`, because a refused one also answers 200.
- `token` prints the access token for clients of your own, such as the import:
  `LOREWYRM_API_URL=<server> DMTOOL_ACCESS_TOKEN=<token> npm run import:seed`. Mail is in Mailpit under `/api/v1/messages`.

### The Studio

`--on studio` opens the built Studio with a user folder of its own for each person. It signs in with its real flow and talks to the
server from its main process. `network` shows those requests too, and `console` what it did outside its window: copied links, opened addresses, saved files.

- Kept away from this computer: the key chain, clipboard, browser, file dialog, notifications, `~/.lorewyrm` and the real agents. The agent
  in the panel is `tooling/verify/fake-agents/claude`, which prints what it hears. The step `agent <tool>` calls the tools with its access.
- On Linux it needs a display, also for the journeys that have a block `on studio`. Without a desktop start one **before** `launch`:
  `Xvfb :99 -screen 0 1920x1200x24 &`, then `export DISPLAY=:99`. Its window is visible on that display, because a hidden one paints nothing there.
- `mail`, `mail-file` and `download` work in the web app only, `no-mail` in both.
- `--update 9.9.0` for `do` and `drive`, or `with update 9.9.0` in the head of a block, starts the Studio with a stand-in for the update server
  that offers this version.
- The sign-in uses the fixed port 47813, so two Studios on this computer cannot sign in at the same moment. A drive waits up to two
  minutes for the other one.

## Evidence

Everything goes to `.verify/evidence/<start>/<feature>/`, which git ignores and `cleanup` keeps: `transcript.txt` with every step,
`<shot>.png` with `<shot>.aria.txt`, long answers in `answers/`, `failure.png` of the last failed step and `failure-<n>.png` of each failed `page`. What the Studio
did is in the folder `studio/` in there. The logs of the builds are in `logs/`, those of the
server, MongoDB, Mailpit and the web app with all traces in `logs/aspire.zip`, written by `cleanup`. `<trace>.zip` is there when you recorded one.

A proof

- takes the way of the user. Never write to the database or call a mutation in place of the step you want to prove.
- shows the action and the state after it, and that state again after `reload`.
- checks the side effect: the API answer, the mail, or what another person sees now.
- covers the entry points that the map lists. Name those you left out.
- looks at the screenshots when the change is visible. A passed step says nothing about the layout.
- shows the D&D plugin with its theme when the change is visible on the character sheet or in a workflow (creation, level up, a changed
  choice): at least one picture in the pull request, where a color matters one in dark and one in light. A fixture plugin or the neutral
  look does not replace it. The journey `plugin-displays` takes such pictures. The repository is public, so they show only content of the SRD
  and invented names, never a text of a book.

## Cleanup

`cleanup` stops the AppHost and the processes that `launch` recorded in `.verify/run/instance.json` and deletes `.verify/run/`. Run it
at the end and after every failed attempt. Never stop anything by name or port: port 5173 belongs to the user.

## Not covered

- **Keycloak:** its login page, registration, realm roles, redirect URIs and client secrets. The local issuer accepts everybody.
- **Production:** HTTPS cookies, the reverse proxy, the container image, real mail delivery, the MongoDB in the cluster with existing data.
- **Studio:** the packed and signed app, its real update, Windows, real agents and their models. `npm run pack:check --workspace=@lorewyrm/studio`
  covers a part of the packed app.
- **Development server:** the launch serves the build. `npm run dev:web` also runs React in strict mode.

## What belongs to this skill

This folder says when and how to prove something. The tool is `tooling/verify/`, a normal tool of the repository with lint, types and tests, so
that other skills and people can use it too. It belongs to this skill all the same: whoever maintains the skill also corrects `tooling/verify/`,
such as a step that is missing or a check of `doctor` that is wrong. Its files are described in `tooling/verify/README.md`.
