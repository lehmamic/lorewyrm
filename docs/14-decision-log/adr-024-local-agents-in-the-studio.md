# ADR-024: Local agents in the Studio

## Context

In the Studio people work with the agent CLI on their own computer and with their own account. The agent needs the data of
the campaign with exactly the rights of the signed-in person. The access token lives for minutes, a working session for
hours. A player's agent must not read files, because the files of a game master can hold every secret. The Studio runs on
macOS and Windows.

## Decision

We will run the CLIs as terminals next to the page and give them the data MCP through a proxy in the `main` process.

- **Terminal instead of chat.** Working sessions are real terminals (`node-pty`, xterm). Approvals, follow-up questions and
  resuming come from the CLI. Small jobs (draft of a session log, summary, style check) run headless and return Markdown
  to copy; nothing is saved.
- **Claude Code, Codex and Antigravity.** Google moved personal accounts from Gemini CLI to Antigravity (`agy`), so that is
  the agent for Gemini. Everything specific to a CLI stays in its folder below `src/studio/src/main/agents/`.
- **Setup in the app.** The Studio detects a CLI, installs it with the official script after a confirmation, updates it and
  starts its login. The renderer sends only the id of the agent, the commands come from `main`. Programs from Homebrew are
  updated by hand.
- **Proxy for the MCP.** `main` listens on `127.0.0.1` with a random port. Every session gets a random secret, and the proxy
  replaces it with a fresh access token per request. It refuses a foreign `Host`, every `Origin` and every other path. For
  jobs it passes on only tools with `readOnlyHint`. The secret ends with the session, and signing out ends all sessions.
- **File access follows the role.** `main` asks the API for the role in the campaign. Only the game master's session gets
  file tools, and works in its own folder. Only Claude Code also confines reading to that folder. Codex limits writing but
  not reading, and Antigravity reads every path that is not denied. Every other case, also a failed request, runs without
  file access in an empty folder.
- **What keeps a player's agent away from files.** Claude Code: no built-in tools and `--restricted`. Codex and
  Antigravity have no switch that is reliable enough, so they run inside `sandbox-exec` on macOS and are refused on Windows,
  with the reason in the settings.
- **Own logins.** Codex and Antigravity get their own home below the user data of the Studio, so their usual settings and MCP
  servers stay out. Claude Code uses the existing login.

## Status

Accepted

## Consequences

- Closing the Studio ends the terminals. A session is resumed from the history of its CLI, because every session has its
  own folder. tmux is not used, it does not exist on Windows.
- In a game master's session, Codex and Antigravity can read other files of the game master on this computer.
- On Windows, sessions as a player and all small jobs need Claude Code.
- Each CLI asks once per session whether its folder is trusted. The Studio does not answer that for the person.
- The sessions of Codex share one login folder, so a player's session could read the history of the same person's other
  Codex sessions on this computer.
- The flags of the CLIs change. A minimum version is checked, and Claude Code needs 2.1.248 for `--restricted`.
- `sandbox-exec` is deprecated by Apple but has no replacement for programs that are not apps.
- Nothing switches to another agent when a quota is used up.
