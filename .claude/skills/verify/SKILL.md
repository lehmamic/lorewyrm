---
name: verify
description: Drives the real Lorewyrm app (DM Tool) to prove that a change works - starts an isolated web app, .NET server, MongoDB, mail and sign-in from this checkout, clicks through a feature in a headless browser as game master, player or administrator, and keeps screenshots, transcripts and API answers as evidence. Use after a change to the web app, @lorewyrm/shared, the design system, the server, GraphQL, MCP, permissions, mail or a rule plugin, when asked to verify, run, start, try, screenshot or demo the app, and before you say that a feature works. Not for the Electron shell of the Studio (npm run smoke).
---

# Verify Lorewyrm

One script starts a complete app that belongs to this checkout only, and drives it like a person would. Run everything from
the root of the repository. Needs `npm ci`, a running Docker, the .NET 10 SDK and the headless Chromium of Playwright
(`npx playwright install --only-shell chromium`).

```sh
node .claude/skills/verify/scripts/verify.ts launch                    # about 10 seconds
node .claude/skills/verify/scripts/verify.ts doctor
node .claude/skills/verify/scripts/verify.ts journey create-campaign   # a feature of the map
node .claude/skills/verify/scripts/verify.ts cleanup
```

**Start with the map:** [`features/README.md`](features/README.md) says how to reach and prove each feature. Run the journeys that
your change touches, then drive what is new in your change with `drive`.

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

After a change: `rebuild-web` for `src/web` and `src/packages` (two seconds, data and sign-in stay). For the server or a rule plugin
run `cleanup` and `launch`.

**Isolation.** Every checkout has its own instance, so worktrees run side by side. One checkout has one instance: `launch` refuses a
second one. Never drive the app of the user (`aspire run`, http://localhost:5173, realm `lorewyrm-local`), it holds their data.

## Doctor

`doctor` changes nothing and exits with 1 when a check fails: processes, ports, containers, health, sign-in, seed, and whether the
running build is older than the code. Run it first when anything looks off. It also prints the addresses of the web app, server,
Mailpit and MongoDB.

## Drive

Steps come from stdin, one per line. The browser stays open between calls, one for each person, so you can look and go on.

```sh
node .claude/skills/verify/scripts/verify.ts drive my-change --as gm <<'STEPS'
signin
click link /^The Dimming Lamps/
see h1 "The Dimming Lamps"
aria main
shot overview
STEPS
```

`my-change` names the folder of the evidence. People for `--as`: `gm` (Greta Gamemaster, owns the sample content, default),
`player` (Paul Player, member of nothing yet) and `admin` (Ada Admin, realm role `administrator`).

### Steps

| Step | Does |
|---|---|
| `signin` | Opens the app and signs in when nobody is |
| `goto <path>`, `reload`, `size <width> <height>` | |
| `click <element>`, `fill <element> "<text>"` | `fill` replaces the text |
| `type "<text>"`, `press "<key>"` | Into the focused element, such as `press "ControlOrMeta+p"` |
| `see <element>`, `gone <element>` | Waits up to 10 seconds until it is visible, or not on the page |
| `text <element> <expected>`, `value <element> <expected>`, `url <expected>` | Waits until it contains the text, has the value |
| `mail "<subject>"` | Waits for the newest mail to this person, prints it and opens its link |
| `shot <name>` | Screenshot and accessibility tree |
| `aria [<element>]` | Prints the accessibility tree. This is how you find names |

An element is `[in <role> <name>]… [first] <role> [<name>]`. A role is an ARIA role, `h1` to `h6`, or `text`. A name is
`"part of the name"`, `="the exact name"` or `/a regular expression/`:

```
click in navigation "Campaign modes" link "Plan"
text in region "I lead" link /The Sunken Crown/ "Aerthos"
```

- Wait with `see` for the new page before `aria`, `shot` or `gone`. A click returns before the page has changed.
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
in `logs/`.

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
| `scripts/verify.ts` | The commands above |
| `scripts/harness.ts` | Background process with the browser and the issuer |
| `scripts/steps.ts` | The steps. Add a new one here and to the table above |
| `scripts/issuer.ts` | The stand-in for Keycloak and the three people |
| `scripts/instance.ts` | What is running, `.verify/run/instance.json` |
