# ADR-006: Deliver compendium content as content packs

## Status

Accepted

## Context

Every rule system needs spells, monsters, items and rule texts. The large collections, such as the D&D 2024 books, do not fit into
a rule plugin: they are licensed per book, come in two languages, have images and change on their own schedule. Their text must not
end up in this repository or in the container image.

## Decision

We will store the compendium entries of all systems in one shape in MongoDB and fill them only by importing versioned content packs.

## Consequences

- Any system gets a compendium by shipping a content pack. The app stores the rule data of an entry without understanding it.
- Every entry and text names its source, which is the basis for the licenses in
  [ADR-008](adr-008-book-licenses-per-user-and-campaign.md).
- An import validates the whole pack before it writes anything. It uses no transaction, an interrupted import is repeated.
- An upload is unpacked in memory, so the size of a pack is limited.
- How several packs share an entry is decided in [ADR-040](adr-040-compendium-entries-with-layers.md).
