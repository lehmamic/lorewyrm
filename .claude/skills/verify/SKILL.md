---
name: verify
description: Drives the real Lorewyrm app (DM Tool) to prove that a change works - starts an isolated web app, .NET server, MongoDB, mail and sign-in from this checkout, clicks through a feature in a headless browser as game master, player or administrator, and keeps screenshots, transcripts and API answers as evidence. Use after a change to the web app, @lorewyrm/shared, the design system, the server, GraphQL, MCP, permissions, mail or a rule plugin, when asked to verify, run, start, try, screenshot or demo the app, and before you say that a feature works. Not for the Electron shell of the Studio (npm run smoke).
---

# Verify Lorewyrm

One script starts a complete app that belongs to this checkout only, and drives it like a person would. Run everything from
the root of the repository. In a fresh clone or worktree run `setup` first: it installs the npm packages and the headless Chromium and
says what else is missing (Docker, the .NET 10 SDK).

**Use the script, do not write your own.** Every click, look, wait and check has a step. When one is missing, add it to `scripts/steps.ts`
with a test, so that the next agent has it too.

```sh
node .claude/skills/verify/scripts/verify.ts launch                    # about 10 seconds
node .claude/skills/verify/scripts/verify.ts doctor
node .claude/skills/verify/scripts/verify.ts journey create-campaign   # a feature of the map
node .claude/skills/verify/scripts/verify.ts do signin 'click link /^The Dimming Lamps/' settle info
node .claude/skills/verify/scripts/verify.ts cleanup
```

**Start with the map:** [`features/README.md`](features/README.md) says how to reach and prove each feature. Run the journeys that
your change touches, then drive what is new in your change with `drive`.

## The command line

| | |
|---|---|
| Instance | `setup`, `launch`, `doctor`, `rebuild-web`, `rebuild-server`, `logs`, `cleanup` |
| Drive | `do` (single steps), `drive` (steps from stdin), `journey` (a feature of the map) |
| Second view | `graphql`, `token` |

- `--help` gives the overview, `<command> --help` arguments and examples, `help steps` the steps. Read them there, not in the source.
- `--json` prints one JSON object with `ok` on stdout for every command. Progress goes to stderr.
- `--dry-run` says what would happen and changes nothing: for `setup`, `rebuild-server`, `cleanup`, `graphql`, and for `do`, `drive` and
  `journey`, where it reads the steps without an instance.
- An error ends with `→` and what to do (`next` in JSON). Do that before you try something else. Exit 1 is a failure, 2 a wrong call.

## Launch

`launch` builds the rule plugins, the server and the web app, starts everything on free ports, waits until it is usable, imports
the invented sample content from `seed/` as the game master and opens the sign-in page. It prints `Ready: <url>`. When a step
fails, it stops everything again and names the log.

| Part | Real or stand-in |
|---|---|
| Web app | The production build, served by `vite preview`, which passes API calls to the server |
| Server | `DmTool.Server` unchanged, environment Development |
| MongoDB, Mailpit | Containers of this instance, empty at the start, data in memory |
| Compendium | The two sample packs in `src/packages/plugin-api/fixtures/content-packs/` |
| Sign-in | A local OIDC issuer instead of Keycloak. The real code flow, cookie and token checks run against it |

After a change, data and sign-in stay:

- `rebuild-web` for `src/web` and `src/packages`, about two seconds.
- `rebuild-server` for the .NET projects and `src/systems`, about six seconds. When the build fails, the server stays stopped.
- `cleanup` and `launch` for the scripts of this skill, or for empty data.

**Isolation.** Every checkout has its own instance, so worktrees run side by side. One checkout has one instance: `launch` refuses a
second one. Never drive the app of the user (`aspire run`, http://localhost:5173, realm `lorewyrm-local`), it holds their data.

## Doctor

`doctor` changes nothing and exits with 1 when a check fails: processes, ports, containers, health, sign-in, seed, and whether the
running build is older than the code. Run it first when anything looks off. It also prints the addresses of the web app, server,
Mailpit and MongoDB.

## Drive

The browser stays open between calls, one for each person, so you can look and go on. `do` runs single steps to find your way, each step
one argument in single quotes. `drive` takes them from stdin, one per line, for a proof.

```sh
node .claude/skills/verify/scripts/verify.ts do 'click in navigation "Campaign modes" link "Plan"' settle 'aria main'
node .claude/skills/verify/scripts/verify.ts drive my-change --as gm <<'STEPS'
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

An element is `[in <role> <name>]… [first] <role> [<name>]`. A role is an ARIA role, `h1` to `h6`, or `text`. A name is
`"part of the name"`, `="the exact name"` or `/a regular expression/`. Find them with `aria`.

To debug: `info` says where you are, `network` and `console` print what happened since you last asked (call `network` before and after a
click), `eval` reads a value, `trace start` and `trace stop <name>` record everything with timing. `logs server` shows the server.

- Wait with `see` for the new page before `aria`, `shot` or `gone`. A click returns before the page has changed. `settle` is for looking
  around; a proof names what it waits for.
- In `fill`, `upload`, `text` and `value` the last part is always the value: `text status "Saved"` looks at the only status.
- When a name matches several elements the step fails and lists them. Narrow it with `in`, `=` or a regular expression, take `first` only
  when any of them is right.
- A drive fails (exit 1) at the first step that fails, and also when the page logs an error although every step passed.

## A second view

What the page shows is not proof that it was stored. Ask the API as the same or another person:

```sh
node .claude/skills/verify/scripts/verify.ts graphql my-change '{ myCampaigns { name } }' --as player
```

`src/schema.graphql` lists the fields. Other surfaces take the token of `verify.ts token --as gm` as `Authorization: Bearer`:
`/mcp` on the server (`tools/list`, `tools/call`; send `accept: application/json, text/event-stream`), and the import with
`LOREWYRM_API_URL=<server> DMTOOL_ACCESS_TOKEN=<token> npm run import:seed`. Mail is in Mailpit under `/api/v1/messages`.

## Evidence

Everything goes to `.verify/evidence/<start>/<feature>/`, which git ignores and `cleanup` keeps: `transcript.txt` with every step,
`<shot>.png` with `<shot>.aria.txt`, `graphql.txt`, and `failure.png` of the last failed step. The logs of the builds and processes are
in `logs/`. `<trace>.zip` is there when you recorded one.

A proof

- takes the way of the user. Never write to the database or call a mutation in place of the step you want to prove.
- shows the action and the state after it, and that state again after `reload`.
- checks the side effect: the API answer, the mail, or what another person sees now.
- covers the entry points that the map lists. Name those you left out.
- looks at the screenshots when the change is visible. A passed step says nothing about the layout.

## Cleanup

`cleanup` stops the processes and containers that `launch` recorded in `.verify/run/instance.json` and deletes `.verify/run/`. Run it
at the end and after every failed attempt. Never stop anything by name or port: port 5173 belongs to the user.

## Not covered

- **Keycloak:** its login page, registration, realm roles, redirect URIs and client secrets. The local issuer accepts everybody.
- **Production:** HTTPS cookies, the reverse proxy, the container image, real mail delivery, MongoDB Atlas with existing data.
- **Studio:** same pages, own shell. `npm run build && npm run smoke` drives it with an API that is a stub.
- **Development server:** `npm run dev:web` behaves differently from the build, see the gotchas of `features/create-character.md`.

## Files

| File | Content |
|---|---|
| `scripts/verify.ts`, `commands.ts` | The commands. A new one is one entry with help, options and result |
| `scripts/cli.ts` | Help, options, errors and JSON, the same for every command |
| `scripts/app.ts`, `setup.ts`, `doctor.ts`, `client.ts` | Starting and stopping, installing, checking, talking to the instance |
| `scripts/harness.ts` | Background process with the browser and the issuer |
| `scripts/steps.ts` | The steps. A new one is one entry with its help, and a test in `browser.test.ts` |
| `scripts/recorder.ts` | Console and network of a page |
| `scripts/journeys.ts` | Reads the steps blocks of the map |
| `scripts/issuer.ts` | The stand-in for Keycloak and the three people |
| `scripts/instance.ts` | What is running, `.verify/run/instance.json` |

`npm run test:verify` tests the rules of the command line and the steps against a small page, and reads every step of the map. It is part of
`npm test` and needs no launched app. It does not run the journeys: run those after a change of the scripts.
