# ADR-024: Local agents in the Studio

## Context

In the Studio people work with the agent CLI on their own computer and with their own account. The agent needs the data of
the campaign with exactly the rights of the signed-in person. The access token lives for minutes, a working session for
hours. Agents are more useful when they can look something up on the web or work with files, but nobody should get that
without choosing it. The Studio runs on macOS and Windows.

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
- **One shared workspace.** Every session works in `~/.lorewyrm`. State, temporary files, login links and the conversation
  stay in a folder per session below the user data. A session from before this decision keeps its own workspace. Small jobs
  get an empty folder of their own.
- **Access is a setting per agent.** Files are off, read, or read and write; the web (search and pages) is off or on. Both
  start off for everyone. They count when a session starts or resumes, whatever the role in the campaign, because it is the
  person's own computer. This replaces the earlier rule that file access follows the role. Small jobs and the connection
  test never get files or web.
- **Files off.** Claude Code: no file tools and `--restricted`. Codex and Antigravity have no switch that is reliable
  enough, so they run inside `sandbox-exec` on macOS and are refused on Windows, with the reason in the settings. They do not
  start in a folder they cannot list, so they see the names in the workspace, but cannot open the files.
- **Files on.** The permissions of the CLI itself apply, wherever the files are, and its prompts stay.
  - Claude Code gets only the file tools of the level. `--restricted` is dropped, because it would confine them to the
    working folder. Rules deny the files of the Studio.
  - Codex reads in its `read-only` sandbox, where requests to leave the sandbox are rejected and tools of the MCP still ask,
    or writes in `workspace-write` with `on-request`. Its commands have no network.
  - Antigravity gets a list of tools without a shell, and rules deny the rest and the files of the Studio.
- **Skills come with the app.** They live in `src/studio/skills/`. Those of others are written by the `skills` CLI and pinned in its
  lock file, own ones (`autor`, `dungeon-master`, `charakter`) lie beside them without an entry there. When a session starts or resumes, the Studio copies them to `.claude/skills` (Claude Code) and `.agents/skills` (Codex, Antigravity)
  of the shared workspace. A record there keeps the hash of what the Studio placed: only an unchanged copy is updated or
  removed. Everything else belongs to the person and stays, also a skill with the same name or an edited copy of a shipped
  one. An edited copy gets no more updates until the person deletes it, so it is better to copy it under another name.
  - Claude Code gets the folder through a small plugin, because `--setting-sources=project` would also load the settings of
    the workspace. Its own bundled skills and shell commands in skills are off. No session may write to the plugin folder with
    the file tools of Claude Code or Antigravity, and the Studio clears it of everything else before each start.
  - Codex loads the folder by itself, but also the personal skills. Each of those is switched off in the profile of the session.
    Without files it has no execution environment and looks only in its home, so the home of the session links to the folder.
  - An own skill is one `SKILL.md` without further files, because Claude Code without access to files loads a skill but cannot
    open what it points to. So `autor` and `dungeon-master` both carry the rules for the voice of the texts. Rule values are never
    in a skill, it says which tools of the data MCP to ask. The evals are in `src/studio/skills/evals/`, outside of what is packed.
  - In the macOS sandbox the skills folder is readable, the rest of the workspace still is not. Small jobs get no skills.
- **The person's own agent setup stays out.** No settings, hooks, allow rules, personal skills, memory files or MCP servers
  of the person are loaded. From the shared workspace only skills are loaded, no settings, hooks or MCP servers. Codex gets its instructions through a profile per
  session in its home, not through a file in the workspace.
- **Resuming in a shared folder.** Claude Code resumes by the id of the session. Antigravity has a home per session. Codex
  resumes the newest conversation whose instructions carry the id of the session, and never the last one of the folder.
- **Own logins.** Codex and Antigravity get their own home below the user data of the Studio, so their usual settings and MCP
  servers stay out. Claude Code uses the existing login.

## Status

Accepted

## Consequences

- Closing the Studio ends the terminals. A session is resumed from the history of its CLI. tmux is not used, it does
  not exist on Windows.
- A player's agent can read files when the person switches it on, also files of a game master on the same computer.
- With files on, Codex reads every file of the person without asking, also the login folder of the Studio. After an approval
  a command of Codex can also use the network. The settings say so.
- With web and files on, a manipulated page could try to make an agent send data away. Both are off by default, the
  instructions treat pages as content, and the prompts of the CLI stay.
- Antigravity cannot be told to ignore `AGENTS.md`, `GEMINI.md` and `.agents` in its working folder. Claude Code and
  Antigravity may not write them there, but Codex and the person can.
- Without access to files Codex and Antigravity see the list of skills, but have no tool to open one. Whether naming a skill
  loads it there is not confirmed. Claude Code loads skills at every level.
- With write access Codex can leave a skill in the workspace that later sessions load. It has no shell and
  no hooks in Claude Code and Antigravity, but it can ask for tools through `allowed-tools`: Claude Code asks before it starts
  such a skill, and then not again for each of these tools.
- A personal skill of Codex that is added during a session can show up until the next start.
- The skills in the lock file are texts and scripts of others. `brainstorming` brings a local web server that only Codex with files could
  start, and it speaks of repositories and commits. The instructions of the session say that such steps do not apply.
- The names of the web, search and listing tools of Antigravity come from its program and changelog, not from its
  documentation. Its program has a file permission check for `grep_search` and `list_dir`, but none was found for
  `find_by_name`, and it is not confirmed that a search from a folder above skips the files that rules deny.
- A session with its own workspace denies the folders of the other sessions that exist when it starts or resumes. For a
  session started later only the prompts of the CLI apply until the next resume.
- If Codex changes the format of its conversations, a resumed session starts a new conversation instead of a wrong one.
- On Windows, Codex and Antigravity need access to files, and all small jobs need Claude Code.
- Each CLI asks once per session whether its folder is trusted. The Studio does not answer that for the person.
- The sessions of Codex share one login folder, so a session could read the history of the same person's other Codex
  sessions on this computer.
- The flags of the CLIs change. A minimum version is checked, and Claude Code needs 2.1.248 for `--restricted`.
- `sandbox-exec` is deprecated by Apple but has no replacement for programs that are not apps.
- Nothing switches to another agent when a quota is used up.
