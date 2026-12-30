# The app as a command line

Starts an isolated app from this checkout (server, MongoDB, mail and web app with .NET Aspire, and a sign-in of its own) and drives it in the web app, in the Studio, over MCP and over the API. Start with
`node tooling/verify/verify.ts --help`. How to prove a change with it: `.claude/skills/verify/SKILL.md`.

| File | Content |
|---|---|
| `verify.ts`, `commands.ts` | The commands. A new one is one entry with help, options and result |
| `cli.ts` | Help, options, errors and JSON, the same for every command |
| `lifecycle.ts`, `setup.ts`, `doctor.ts`, `client.ts` | Starting and stopping, installing, checking, talking to the instance |
| `aspire.ts` | Starts and asks the AppHost through the Aspire CLI. What it changes in the AppHost is in `src/DmTool.AppHost/VerificationExtensions.cs`, only in a Debug build |
| `harness.ts` | Background process with the windows and the issuer |
| `surface.ts`, `web-surface.ts`, `studio-surface.ts` | What differs between the web app and the Studio, such as widths, going offline and the PDF |
| `studio-stand-ins.cjs` | Loaded into the Studio: key chain, clipboard, browser, dialogs, the cut connection |
| `fake-agents/` | The stand-in for the agent in the Studio, never a real CLI |
| `fake-agents/codex` | Makes pictures. `[used-up]` or `[no-picture]` in the prompt makes it fail, the step `prompt` shows what it got |
| `steps.ts` | The steps. A new one is one entry with its help, and a test in `browser.test.ts` |
| `api-steps.ts`, `api.ts` | The steps that call the server, and the clients for GraphQL, MCP, HTTP and the `lorewyrm` command |
| `mail.ts` | Finds and reads the mails in Mailpit and their files |
| `recorder.ts` | Console and network of a page |
| `report.ts` | The result of a drive and its steps |
| `journeys.ts` | Reads the steps blocks of the feature map in `.claude/skills/verify/features/` |
| `studio-release.ts` | The stand-in for the newest release of the Studio on GitHub, which decides which plugin versions stay |
| `issuer.ts` | The stand-in for Keycloak, the three people and the client `lorewyrm-publisher` |
| `instance.ts` | What is running, `.verify/run/instance.json` |

## Rules

- Every error says what to do next (`CliError`), every command has `--json`, and what stops, deletes, installs or writes has `--dry-run`.
- `--help` and `setup` work before `npm ci`. So only `steps.ts`, `harness.ts` and the surfaces may load Playwright, and commands load `steps.ts` late.
- `npm run test:tooling` tests the rules of the command line and the steps against a small page, and reads every step of the map. It needs the
  headless Chromium (`setup` installs it) and no launched app. It does not run the journeys: run those after a change in here.
