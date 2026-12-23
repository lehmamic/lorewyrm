# ADR-042: Make data migration part of the plugin contract

## Status

Accepted

## Context

Characters, stat blocks, encounters and texts refer to data of plugins and packs, which now change on their own schedule
([ADR-039](adr-039-plugins-and-content-packs-outside-the-app.md)). Existing content must survive every version. Only the plugin understands the
state of a character, so the server cannot migrate it alone. Renamed entries break references silently, and obsolete data stays forever
because nobody sees where it is still used.

## Decision

We will let every plugin version migrate the state of all earlier ones, and let entries name the ids they replace. Obsolete data is deleted by
an administrator, not automatically.

## Consequences

- A plugin that changes the shape of its state has to bring the migration, or its release fails.
- A failed migration loses nothing. The character stays playable with its stored values, but its choices are locked until a higher version
  migrates it.
- An administrator can take back a migration run for 30 days, then its backup is deleted.
- Replaced minor and patch versions of a plugin are the second exception from the manual cleanup
  ([ADR-041](adr-041-separate-versions-of-app-api-plugins-and-packs.md)).
- Every new place that stores an entry id has to take part in the rewriting of ids. Otherwise a cleanup can break it.
