# ADR-006: Compendium and content packs

## Context

Every rule system plugin brings entries (spells, monsters, items, rules). The large ones, such as the D&D 2024
books, do not belong in a plugin: they are licensed per book, come in two languages, have images and change on their
own schedule. The task 10b asks for a compendium that stores the entries of all systems in one shape, searchable and
resolvable by id over GraphQL and MCP without a campaign, an import that is idempotent and all or nothing, generic
prerequisites, and a text selection by source (decision D5 of the rule system analysis: show the text of the highest
unlocked source, keep a differing SRD text as a variant).

## Decision

We will store compendium entries in one MongoDB collection, fed by content packs that are imported through one
command, and select the text per request from the unlocked sources.

- **Entry.** *Changed by [ADR-040](adr-040-compendium-entries-with-layers.md), once built: an entry has one layer per pack, each
  with its own text, image and rule data.*
  The id is `<system>:<type>:<slug>` (`CompendiumEntryId`; the v1 schema calls the kind `type`). An entry
  has a localized name and Markdown description, `sources` (each a declared source of the pack with an optional page),
  `variants` (the text of another source), an optional `image`, `untranslated` languages, the rule data of the v1
  vocabulary (`data`, `choices`, `grants`, `rolls`, `progression`, `params`, `capacity`), `prerequisites` and a
  `schemaVersion`. The schema only grew (API 1.1); plugin packs may use the same fields.
- **Content pack.** A folder with `pack.json` (`ContentPack`: a manifest with id, system, semver version,
  `originalLanguage`, `languages` and `sources`, plus the entries) and an `images` folder. A source is `srd` (open,
  always shown) or `book` (shown only when unlocked) and names its license. `tooling/validate-content-pack.ts`
  checks a pack before it is shipped; the server checks it again on import.
- **Import.** *Changed once built: other content under the same version is refused
  ([ADR-039](adr-039-plugins-and-content-packs-outside-the-app.md)); a pack writes and removes only its own layers
  ([ADR-040](adr-040-compendium-entries-with-layers.md)); removed entries can be cleaned up
  ([ADR-042](adr-042-migration-and-cleanup-of-plugin-data.md)).*
  `ImportContentPackCommand` parses and validates the whole pack (schema, catalog system, ids, sources,
  languages, images) and writes nothing if anything is wrong; the rejection lists every problem. A pack hash equal to
  the stored one returns `unchanged` without writes. Otherwise only entries whose own hash changed are upserted in bulk,
  and entries left out are marked removed (still resolvable by id). We do not use transactions: Atlas and the local
  container would need a replica set, and an interrupted bulk write is healed by running the import again. The stored pack hash
  is cleared before the first write, so after an interruption any version of the pack is compared in full.
  Images go into the GridFS bucket `images` (ADR-004) under an id derived from their SHA-256, without uploader.
- **Delivery.** *Changed by [ADR-039](adr-039-plugins-and-content-packs-outside-the-app.md): plugins and packs share
  `POST /admin/packages`; `/admin/content-packs` stays as an alias. An upload with other content under the same version is refused.*
  Book content never goes into this repository or the container image. The server imports every pack
  under `Compendium:PackPath` at start, like the bundled plugins; locally the AppHost passes it from its own
  configuration. In the cluster an administrator or CI uploads the pack as a zip to `POST /admin/content-packs`
  (`npm run packs:upload`, see [Content packs](../03-content-packs.md)). `UploadPackageCommand` checks the realm
  role `administrator` or `package-publisher`, unpacks in memory and uses the same `ContentPackImporter` as the start. An upload instead of a volume:
  it needs no extra storage in the cluster, and plugins take the same way. REST instead of GraphQL,
  because a mutation would carry the archive as Base64.
- **Text selection (D5).** *Changed by [ADR-040](adr-040-compendium-entries-with-layers.md), once built: the best open layer wins, the SRD
  layer comes from the plugin, and between two books the newest one or the order of the campaign decides.*
  The text of the best unlocked source wins: a book before the SRD, and a variant of that
  source before the main text. If no source is unlocked, only the name is shown and the entry is `restricted`:
  it carries no rule data or tags, has no resolved rolls, counts as not found in a prerequisite check and cannot be rated in an
  encounter.
  Missing translations fall back to the original language of the pack, then English; the response says which
  language was served. An image is shown only when the primary source is unlocked. Which books are
  unlocked depends on the campaign of the request (ADR-008); a search leaves out and does not count restricted entries.
- **Prerequisites.** Data (`{ all: [...] }`, `{ any: [...] }`, `{ not: ... }`, `{ value: <value key>, min: n }`,
  `{ has: <entry id> }`), evaluated by a specification in the domain (`And`, `Or`, `Not`, `Min`, `Has`) that returns
  the unmet conditions. The minimum uses `value` instead of `ability`, because the core knows no D&D terms. Special
  cases stay in `validateChoices` of the plugin.
- **Search.** *Changed by [ADR-040](adr-040-compendium-entries-with-layers.md), once built: a search looks only at open layers.*
  A lower-cased search text (names in all languages, tags, slug) on each document, filtered by system and
  types, sorted by id and paged by offset. About 1,500 entries per system need no text index.

## Consequences

- Any system gets a compendium by shipping a content pack; no code branches on a system.
- Book text sits in the database. Without an assigned and unlocked book (ADR-008) the server delivers only SRD
  text.
- An upload holds the archive and its unpacked content in memory. It is limited to 90 MB (the tunnel allows 100 MB per
  request), 5,000 files and 256 MB unpacked; a larger pack needs an upload in parts.
- An import goes on when the client or the tunnel gives up; the same upload again then returns `unchanged`.
- The import keeps all images of a pack in memory once per start; the D&D pack scales images to 800 px WebP.
- A third language needs no change: a pack lists it in `languages`, entries without it fall back.
