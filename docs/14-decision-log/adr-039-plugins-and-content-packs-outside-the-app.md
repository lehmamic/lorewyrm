# ADR-039: Move rule plugins and content packs out of the app repository

## Status

Accepted

## Context

The D&D 2024 plugin is part of this repository and of the server image, so every rule fix is a deploy of the app. Content packs can be
uploaded, but only by a person in a browser. The open SRD data of the plugin is generated from the private book pack, so the open
part depends on the closed one. Authors need a checkout of the app for its tools.

We considered a repository of its own for the plugin API too. A change of the API is nearly always a change of the server, so it stays here.

## Decision

We will keep each rule system and the book packs in repositories of their own and release them through one upload endpoint of the server,
without a deploy of the app. The plugin API and the CLI stay in this repository and are published on npm.

## Consequences

- A rule fix or a new system needs no deploy of the app.
- The plugin repository is public and never contains book text. The book packs are private and are checked against the plugin, not the other
  way round.
- An app change can break a plugin that is not in its repository. A CI job against the plugins in production is the only guard.
- Releases need no approval, so the checks before the upload carry the whole risk. The way back is a higher version.
- A version is immutable. Every change of a pack needs a new one.
- CI uploads with a Keycloak client that may do nothing else.
