# ADR-040: Compendium entries with layers

## Context

A compendium entry belongs to exactly one content pack, and the import refuses an id of another pack
([ADR-006](adr-006-compendium-and-content-packs.md)). The SRD text is a variant inside the book pack. So the compendium is empty
without a book pack, although the plugin knows the whole SRD, the pack cannot be split into one per book, and a book cannot
reprint an entry of another. The plugin and the book pack also hold two copies of the SRD.

This was decided on 2026-12-21 and 2026-12-22 and is built step by step in the releases 0.3.0 to 0.6.0. Until a part is built,
the older ADRs describe the running system.

Built: the layers, the choice per request, the rule for the same source in two layers, the search, the rewrite of every document
(step 1 below), packs that write only their own layers of entries and chapters, the facets of the plugin, `published`, the order of
the books and the warning, retiring a pack ([ADR-042](adr-042-migration-and-cleanup-of-plugin-data.md)), and the SRD layer of the
plugin: its packs in `compendium/` are imported on upload and at start, and every plugin call reads the open layers first and the
plugin pack second. Also the SRD as a book: shelf, reader and book search show `srd` sources with chapters to everyone, with license
and attribution. The D&D plugin still holds the SRD in its pack until 0.5.0. Not built: the chapters of the D&D SRD.

## Decision

We will store one document per entry id with one layer per pack, and choose the layer per request from the open sources.

- **Layer.** `CompendiumEntry.layers[]`. A layer holds its pack, sources, texts, variants, image, rule data, prerequisites,
  facets, search text, hash and whether it is removed.
- **A pack owns its layers only.** An import adds a layer to an entry of another pack instead of refusing it, and the result names
  these ids. Leaving an entry out removes the layer of this pack. The entry is removed when all its layers are, and stays
  resolvable by id as today. Chapters of books belong to a pack in the same way; the shelf shows each book once, with the chapters
  of one pack.
- **Choice per request.** `ICompendiumSourceAccess` ([ADR-008](adr-008-book-licenses-per-user-and-campaign.md)) says which sources
  are open. A book wins over the SRD, and the SRD is always open and always the fallback. Text, image, rule data, prerequisites
  and rolls come from the chosen layer. Without an open layer only the name is shown, as today.
- **The SRD comes from the plugin.** The plugin package brings the pack `dnd-2024-srd`
  ([ADR-039](adr-039-plugins-and-content-packs-outside-the-app.md)). The highest installed release version of the system provides
  the layer, because the compendium has no campaign and so no pinned major. SRD data changes only compatibly within a system; an
  edition with another data shape is a new system id. Rule calculations use the open layers first and then the plugin pack, which
  old plugin versions still need.
- **Books that contradict each other.** The newest source wins. A book source may name its date in `published`; without one it
  counts as the oldest. A game master can order the unlocked books of a campaign, and this order wins over the date. It is stored
  on the campaign, per book.
  - `published` (API 1.15) is `YYYY-MM` or `YYYY-MM-DD`; a month counts as its first day. When several packs have the book, the date comes
    from the first of them that has one; a retired pack counts only when no active one has the book. Books with the same date, or without any, are decided by the rule for the same source below.
  - A book unlocked after the game master set the order goes before the first book it beats by date, otherwise to the end. A locked book
    loses its place with the next change of the order.
  - The books of the campaign come before those that only the caller has open. Otherwise a newer book of a player would beat the order
    of the game master, and the same character would have other values for the two.
- **A warning instead of a silent choice.** The import result and the books of the campaign name the entries whose rule data
  differs between two books. A hash over the rule data decides, not the text, so another translation does not warn. Only who has
  both books open sees both versions.
  - The hash covers `data`, `choices`, `grants`, `rolls`, `progression` and `prerequisites`, with sorted keys and without translated labels.
    It is calculated when it is needed and not stored.
  - A link names the wanted version by its source (`?version=<source>`). It is shown only when this book is open.
- **The same source in two layers.** For the SRD the layer of the plugin wins, otherwise the pack that was imported first. This
  happens while a pack is replaced by others. Each layer and pack keeps the date of the first import. Equal dates are decided by the
  id of the pack. Chapters follow the same rule per book, not per section, so a book never mixes two packs. A pack whose first import has
  not finished comes last.
- **Identical entries are not merged across packs.** A merged layer would have several owners and would have to be split when one of
  its packs changes or goes, and page, image and import date exist per pack. Instead an answer lists the sources of the chosen
  layer first and then those of the other live layers. Within one pack, an entry printed in several books stays one layer with
  several sources.
- **Facets belong to the plugin.** Which `data` key is a filter is knowledge of the system, so it moves into the plugin pack. A
  content pack only adds labels for values the plugin does not name. Facets in existing packs count until the plugin has them.
  - `PluginPack.facets` (API 1.13) of the highest installed release counts for every entry of the system, also in a campaign pinned to an
    older major, because the values are stored once per entry.
  - An entry gets the facets of the plugin and those only its own pack declares. A value that is no scalar is ignored at a key that only the
    plugin declares, and a reason to reject the pack at one the pack declares.
  - After every install of a plugin, also an unchanged one at start, `FacetRefresh` calculates the values from the stored rule data and writes
    the entries that differ. An interrupted run is finished by the next install. The hash of a layer covers only the facets of its pack.
  - Values that are all numbers or fractions are sorted as numbers, because JSON does not keep the order of keys that look like integers.
- **The SRD as a book.** Shelf, reader and book search also show `srd` sources with chapters, for everyone and with the
  attribution. The chapters of the D&D SRD come after version 1.0.0 of the plugin.
- **Search** looks only at open sources. One layer can hold a closed book name next to the open SRD text, so the search text, the sort
  names, facets and tags are stored per source (`searchViews`). The slug is not searched any more, because it comes from the book name.
- **The rewrite checks itself.** The migration at start compares the answers of every document before and after, for each combination of
  open sources that matters. On a difference it writes nothing, logs the ids and aborts the start; the old pod keeps running. The former
  fields of a document are still written, for the old pods and a rollback, until a later release.

Production is switched in this order, so that nobody loses the SRD in between:

1. Rewrite every document into one layer of its pack. Answers stay the same, except for the search.
2. Install `dnd-2024@1.0.0`, which adds the SRD layer.
3. Upload the packs per book next to `dnd-2024-core`.
4. Retire `dnd-2024-core`, once it is shown that the plugin has each of its SRD entries.

Ids of systems, entries and sources stay the same, so licenses, unlocks, characters and links are not touched.

We rejected a priority in the pack, because its author does not know the other packs. We also rejected a choice per entry: it
is state per campaign and entry that gets stale with every pack update. We come back to it if the order per book turns out to
be too coarse.

## Status

Accepted

## Consequences

- Everyone can look up the free rules without a book, a license or a campaign.
- A search no longer finds the name of a closed book variant. That closed the leak named in the consequences of ADR-008.
- There is one copy of the SRD. Clients no longer load about 2 MB of it with every plugin version.
- A changed order of the books changes characters. They are calculated again when the sheet is opened, by the rules in
  [ADR-041](adr-041-separate-versions-of-app-api-plugins-and-packs.md).
- Entry ids are a contract between plugin and packs: layers find each other only by the id. Renaming one needs `replaces`
  ([ADR-042](adr-042-migration-and-cleanup-of-plugin-data.md)).
- Two majors of a plugin share one SRD layer. If that is not enough, the layer can be kept per major later.
