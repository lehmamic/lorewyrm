# ADR-034: Agents outside the Studio sign in with metadata documents or a fixed client

## Context

The data MCP should work with any agent, not only with those the Studio starts. By the MCP specification an agent finds
Keycloak through the 401 of `/mcp`, but it also has to be a client there, and every agent has its own redirect addresses.
There are three ways: a client created by hand, Client ID Metadata Documents (CIMD, the client ID is the URL of a document
that describes the agent), and dynamic client registration (DCR, anyone can create clients).

## Decision

- **CIMD for the agents of trusted vendors.** Client policies in both realms (`infrastructure/keycloak-cimd.tf`) accept
  client IDs from `claude.ai`, `vscode.dev` and `chatgpt.com`. The user enters only the address of the MCP.
- **The fixed public client `lorewyrm-mcp` for all other agents on the user's computer.** Its redirects are loopback addresses
  only (any port and path). Keycloak remembers consent per user and client, not per redirect: with the callbacks of Claude
  and ChatGPT, a consent given to a local agent would also let somebody else's connector in without a question. The web
  agents have their own clients through their metadata documents, and so their own consent.
- **DCR stays closed.** It lets anyone fill the realm with clients under any name. It becomes a topic again only when an
  agent we need cannot do without it.
- **Every agent needs the user's consent**, because the client ID of an agent is public and the redirect addresses of web
  agents are shared by all their users. The consent page is the protection against somebody else's connector.
- **PKCE with S256 is enforced for all of them.** For CIMD clients this takes a second policy: the condition on the client
  ID covers only the start of a sign-in and does not trigger the PKCE check.
- **The audience `lorewyrm-api` is a default scope of the realm**, because CIMD clients get the realm's default scopes.
- **The role `administrator` reaches their tokens through its own scope `lorewyrm-administrator`.** CIMD clients have no full
  scope, so a client scope has to map the role. In `lorewyrm-api` the mapping would lock everyone else out: Keycloak
  drops a scope with role mappings for users without the role, and the audience with it.
- **`/mcp` answers GET and DELETE with 405.** The transport is stateless and maps only POST. The fallback of the web app
  would answer a client that opens a stream with `index.html`.

## Status

Accepted

## Consequences

- CIMD is experimental in Keycloak (feature `cimd`, on in the repo `infrastructure-as-code`) and can change with an upgrade.
  Versions before 26.8.4 reject documents with unknown properties. The image tag is pinned there and raised by hand.
- The documents belong to the vendors. A new logo host or a `scope` property in one breaks the sign-in of that agent until
  the policy is adjusted. `lorewyrm-mcp` is the way out only for agents on the user's computer; Claude and ChatGPT in the
  web have none until then.
- All agents that use `lorewyrm-mcp` share one consent.
- Keycloak stores one client per CIMD client ID and realm, outside Terraform.
- Every new client in the realms gets the audience `lorewyrm-api` by default. A client that must not reach the API needs its
  own scope assignment.
- The tools of the data MCP are the same for all agents. What the App MCP offers stays in the Studio.
