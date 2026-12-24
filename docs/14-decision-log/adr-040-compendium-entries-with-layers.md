# ADR-040: Store compendium entries with one layer per content pack

## Status

Accepted

## Context

A compendium entry belonged to exactly one content pack, and the SRD text was a variant inside the book pack. So the compendium was empty
without a book pack, the pack could not be split into one per book, and a book could not reprint an entry of another.

When two books contradict each other, one has to win. We rejected a priority in the pack, because its author does not know the other packs, and
a choice per entry, because it gets stale with every update of a pack.

## Decision

We will store one document per entry with one layer per pack and choose the layer per request from the open sources. A book wins over the SRD,
and between books the order of the campaign wins, then the newest.

## Consequences

- Everyone can look up the free rules without a book, a license or a campaign. The SRD comes from the rule plugin.
- A pack writes and removes only its own layers. Identical entries of two packs are not merged.
- Entry ids are a contract between plugin and packs, because layers find each other only by the id.
- Another order of the books changes the calculated values of characters.
- All majors of a plugin share one SRD layer.
