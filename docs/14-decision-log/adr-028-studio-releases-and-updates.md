# ADR-028: Distribute the Studio through GitHub releases with automatic updates

## Status

Accepted

## Context

Game masters should install the Studio without a warning and get new versions without doing anything. macOS updates only signed apps. The
Studio runs agents and holds texts people are writing, so a restart at the wrong moment loses work. Ibis Tutor solves the same with
`electron-builder` and `electron-updater`.

## Decision

We will publish signed and notarized macOS builds as GitHub releases of this repository, and the Studio updates itself from there.

## Consequences

- We need no update server and no token in the app. The repository has to stay public.
- A release is started by hand. An unsigned build cannot be published.
- The Studio lags behind the server, so the API has to keep serving older versions.
- A restart waits for unsaved input and running agents, so every editor has to announce its unsaved input.
- The update between two signed versions cannot be tested in CI and stays a manual check.
- Windows has no signed build and no updates yet.
