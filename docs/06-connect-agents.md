# Connect your own agent

The data MCP works with any agent that speaks MCP over HTTP, not only with the agents of the Studio. The agent signs in
as you through Keycloak and may do exactly what you may do in the app. An administrator's agent is an administrator.

| | Address |
|---|---|
| Production | `https://lorewyrm.lehmamic.ch/mcp` |
| Local (`aspire run`) | `http://localhost:5280/mcp`, realm `lorewyrm-local` |

## How the sign-in works

1. The agent calls the address, gets a 401 and finds Keycloak through it.
2. The browser opens the sign-in. The first time, a consent page names the agent. **Accept only when you have just started
   the sign-in in that agent yourself.**
3. The agent gets its tokens and renews them itself.

There are two ways to be known to Keycloak:

- **By its metadata document.** The agent identifies itself with a URL, and you enter nothing but the address. This works
  for Claude Code, Claude, VS Code, Codex and ChatGPT.
- **By the fixed client ID `lorewyrm-mcp`**, for every other agent on your computer. It is a public client: there is no
  secret, leave that field empty.

Keycloak asks for your consent once per client. All agents that use `lorewyrm-mcp` share one consent, shown as "Lorewyrm for
agents": after the first one, the next is not asked again.

## Agents

No agent has been tried yet. The metadata documents were tested on 2026-12-22 with a script against a local Keycloak
26.8.4: Claude Code, Claude, VS Code and Codex got a token, ChatGPT got an authorization code (the script cannot sign as
ChatGPT to exchange it).

| Agent | Way in | Status |
|---|---|---|
| Claude Code | metadata document, or `lorewyrm-mcp` | not yet tried |
| Claude (web, desktop) | metadata document | not yet tried |
| VS Code | metadata document | not yet tried |
| Codex | metadata document, or `lorewyrm-mcp` | not yet tried |
| ChatGPT | metadata document | not yet tried |
| Gemini CLI | `lorewyrm-mcp` | not yet tried |

### Claude Code

```bash
claude mcp add --transport http lorewyrm https://lorewyrm.lehmamic.ch/mcp
```

Then run `/mcp` in Claude Code and sign in. With the fixed client: add `--client-id lorewyrm-mcp`.

### Claude (web, desktop)

Add a custom connector in the settings under **Connectors** and enter the address. The connection comes from Anthropic's
servers, so a local address does not work.

### VS Code

Add an MCP server of the type HTTP with the address. VS Code uses its metadata document because Keycloak announces that it
supports them.

### Codex

```bash
codex mcp add lorewyrm --url https://lorewyrm.lehmamic.ch/mcp
```

With the fixed client: add `--oauth-client-id lorewyrm-mcp`.

### ChatGPT

Add a custom MCP server with the address and choose OAuth. The connection comes from OpenAI's servers, so a local address
does not work.

### Gemini CLI

In `~/.gemini/settings.json`:

```json
{
  "mcpServers": {
    "lorewyrm": {
      "httpUrl": "https://lorewyrm.lehmamic.ch/mcp",
      "oauth": {
        "enabled": true,
        "clientId": "lorewyrm-mcp",
        "scopes": ["openid", "profile", "email", "lorewyrm-api"]
      }
    }
  }
}
```

Then run `/mcp auth lorewyrm`.

### Any other agent

Enter the client ID `lorewyrm-mcp`, no secret, and the scopes `openid profile email lorewyrm-api`. The agent must use PKCE
with S256 and a redirect address on `http://localhost` or `http://127.0.0.1` (any port and path).

## What does not work

- **Agents that can only register themselves** (dynamic client registration) and have no field for a client ID. The
  registration is closed on purpose, see [ADR-034](14-decision-log/adr-034-agents-outside-the-studio.md).
- **Web agents with the fixed client**: `lorewyrm-mcp` accepts only redirect addresses on your own computer. Claude and ChatGPT
  use their metadata documents, other web agents do not work.
- **Metadata documents of other vendors**: only the domains in `infrastructure/keycloak-cimd.tf` are trusted. To add one,
  put the host of its client ID into `cimd_client_id_domains`, and every other host in the document (logo, redirects)
  into `cimd_trusted_domains`.

## How long a sign-in lasts

The agent renews its access token (5 minutes) itself. After 30 minutes without use, or 10 hours at most, it asks for a new
sign-in. An agent that requests the scope `offline_access` stays signed in longer; the consent page shows it.

## Withdraw access

Open the [account console](https://auth.lehmamic.ch/realms/lorewyrm/account) > **Applications** and remove the access of
the agent. An access token that is already out stays valid for up to 5 minutes.
