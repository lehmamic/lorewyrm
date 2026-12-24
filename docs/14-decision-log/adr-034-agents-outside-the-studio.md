# ADR-034: Sign in external agents with metadata documents or one fixed client

## Status

Accepted

## Context

The data MCP should work with any agent, not only with those the Studio starts. Every agent has to be a client in Keycloak and brings its own
redirect addresses. There are three ways: a client created by hand, Client ID Metadata Documents (CIMD), and dynamic client
registration, which lets anyone fill the realm with clients under any name.

## Decision

We will accept CIMD from trusted vendors and one fixed public client with loopback redirects for all other agents on the user's computer.
Dynamic client registration stays closed.

## Consequences

- Users of Claude, ChatGPT and VS Code enter only the address of the MCP.
- Every agent needs the consent of the user and PKCE. The consent page protects against the connector of somebody else.
- All agents that use the fixed client share one consent.
- A web agent of a vendor that is not on the list cannot connect.
- CIMD is experimental in Keycloak. An upgrade or a changed document of a vendor can break the sign-in.
