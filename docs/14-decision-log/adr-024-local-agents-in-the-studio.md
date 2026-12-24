# ADR-024: Run local agent CLIs as terminals in the Studio

## Status

Accepted

## Context

People work in the Studio with an agent on their own computer and with their own account. The agent needs the data of the campaign with
exactly the rights of the signed-in person. The access token lives for minutes, a working session for hours.

The CLIs of the vendors already bring approvals, follow-up questions and resuming. A chat panel would rebuild this for every agent and
lag behind each release.

## Decision

We will run the vendors' CLIs as real terminals next to the page and give them the data MCP through a local proxy in the `main` process.
Access to files and the web is a setting per agent and off by default.

## Consequences

- The access token never reaches a CLI. Each session gets its own secret, which ends with the session.
- We depend on flags and behavior of foreign CLIs that change without notice. Everything specific to one CLI stays in its own folder.
- The settings, hooks and MCP servers of the person are not loaded into a session.
- Codex and Antigravity have no reliable switch to block files. They run in the macOS sandbox, and on Windows only with access to files.
- With files and web switched on, a manipulated page could make an agent send data away. The person takes that risk by choice.
