# ADR-025: Steering the app through its commands

## Context

At the table the agent should show things instead of describing them: open a stat block, go to the next turn, put a draft into
the editor. The app already has a registry of everything a person can do through ⌘P (`AppCommands`). Some of these
commands write data, and the agent already has the data MCP for that. An app that moves on its own must stay visible and
must give way to the person at once.

## Decision

We will let agents steer the app only through the registry `AppCommands`, with a small adapter per host.

- **One core, several adapters.** `createAppSteering` in `@dm-tool/shared` reports the view and lists, searches and runs
  commands. The adapter passes which commands it allows. The Studio is the first one, an assistant in the web app can be the
  next with fewer commands.
- **Every command declares its `effect`.** `Show` changes only the interface, `Play` moves the position in a running
  session, `Change` writes data. The Studio allows `Show` and `Play`, and no command of the section `Agent`.
- **"Next turn" is the one exception.** `initiative.next` is `Play`. It saves the fight, so it is not a pure change of the
  interface, but the data MCP has no tool for fights and it is the main use at the table. It runs through the same queue as
  the button and offers undo.
- **A second MCP server, `lorewyrm-app`.** It has the path `/app` at the listener of the MCP proxy and uses the secret of the
  session. The proxy for the data stays a pass-through. Jobs without a person do not get it.
- **Four fixed tools.** `current_view`, `list_commands`, `search_commands` and `run_command`, because the commands
  change with every page. The server is stateless JSON-RPC without an SDK, as the proxy already reads these messages.
- **The person hands over and takes back the control.** Writing to a session gives that session the control. Any other click
  or key press in the app takes it away, also from commands that still wait. Reading stays allowed. A pill names the
  command that runs.
- **Drafts are saved by the person.** `article.edit` opens the editor of the open article with a draft. While an editor has
  unsaved changes, the agent can only run commands of the open page.
- **No question per command.** The CLIs run the tools of `lorewyrm-app` without approval.

## Status

Accepted

## Consequences

- A text in the campaign that tries to instruct the agent can move the interface, but not write data, except for one "next
  turn" at a time.
- A command that writes data but declares `Show` opens a gap. The field is required and a test lists the core commands with
  their effect.
- Taking over does not undo: a navigation that has started finishes.
- Only the editors for articles and stat blocks announce unsaved changes. The agent could leave other forms.
- A new article cannot be drafted in the editor. The agent first creates it through the data MCP.
- Commands of a page appear when its data is loaded, so the agent has to list again after a change of page.
