# ADR-041: Version app, plugin API, plugins and packs separately

## Status

Accepted

## Context

Plugins and packs get releases of their own ([ADR-039](adr-039-plugins-and-content-packs-outside-the-app.md)). The Studio is the hard case: it
runs plugins with the host API of its own build and is not deployed with the server. The first plugin for a newer API minor would break every
Studio that is not updated.

## Decision

We will version the app, the plugin API, plugins and content packs separately. Clients send the API versions they support, and the server
returns the highest plugin version they can run.

## Consequences

- No Studio is forced to update. When no installed plugin version fits, it asks for an update and shows stored values.
- The server calculates with the highest version, so values can differ from an old Studio until it is updated.
- A plugin major breaks stored characters and needs a confirmation per campaign. Minor and patch versions apply on their own.
- Replaced plugin versions are deleted, also when the newer one needs a newer API. Per major at most two releases stay: the newest, and the highest
  that the newest published Studio can run. There is no way back to a deleted one, only a higher version.
- Every release of the Studio publishes the API versions it supports. While they are unknown, no version is deleted.
- An API major stays supported as long as an installed plugin needs it.
