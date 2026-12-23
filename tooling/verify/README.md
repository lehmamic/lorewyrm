# The app as a command line

Starts an isolated app from this checkout (web app, server, MongoDB, mail, sign-in) and drives it in a headless browser. Made for agents,
useful for everybody: `node tooling/verify/verify.ts --help`. How to prove a change with it: `.claude/skills/verify/SKILL.md`.

| File | Content |
|---|---|
| `verify.ts`, `commands.ts` | The commands. A new one is one entry with help, options and result |
| `cli.ts` | Help, options, errors and JSON, the same for every command |
| `lifecycle.ts`, `setup.ts`, `doctor.ts`, `client.ts` | Starting and stopping, installing, checking, talking to the instance |
| `harness.ts` | Background process with the browser and the issuer |
| `steps.ts` | The steps. A new one is one entry with its help, and a test in `browser.test.ts` |
| `recorder.ts` | Console and network of a page |
| `journeys.ts` | Reads the steps blocks of the feature map in `.claude/skills/verify/features/` |
| `issuer.ts` | The stand-in for Keycloak and the three people |
| `instance.ts` | What is running, `.verify/run/instance.json` |

Rules

- Every error says what to do next (`CliError`), every command has `--json`, and what stops, deletes, installs or writes has `--dry-run`.
- `--help` and `setup` work before `npm ci`. So only `steps.ts` and `harness.ts` may load Playwright, and commands load `steps.ts` late.
- `npm run test:tooling` tests the rules of the command line and the steps against a small page, and reads every step of the map. It needs the
  headless Chromium (`setup` installs it) and no launched app. It does not run the journeys: run those after a change in here.
