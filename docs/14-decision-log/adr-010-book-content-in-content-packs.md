# ADR-010: Book content in content packs

## Context

A campaign should be able to read the books its game master unlocked (ADR-008), with chapters, images and search. Until
now a book was only an id and a name, and an entry knew at most a page number. The compendium also needs filters such as
spell level or challenge rating, but the app must not know what a level is: every rule system has other data (ADR-005).

## Decision

We will deliver the text of books and the definition of filters in the content pack, next to the entries.

- **Books.** *Changed by [ADR-040](adr-040-compendium-entries-with-layers.md): chapters belong to a pack, and a book is shown with
  those of one pack. `srd` sources with chapters can be read by everyone.*
  `pack.books[]` holds chapters and sections. A section is localized GitHub Markdown without HTML, at most
  300,000 characters per language. `entries` may be empty, so every book can be a pack of its own.
- **Links in the text.** `images/<file>`, `entry:<entry id>` and `section:<chapter>/<section>`. The import rejects a
  broken image or section link. An entry link may point to another pack, so only its form is checked.
- **Facets.** *Superseded by [ADR-040](adr-040-compendium-entries-with-layers.md): the plugin defines the facets, a content pack only
  adds labels. A facet only a pack declares still works as described here.*
  `manifest.facets[]` names the `data` keys of a type that can be filtered, with labels. The server stores
  the values with the entry and counts them. No code knows a key.
- **Access.** `IBookContentRepository` is read only together with `ICompendiumSourceAccess` (architecture test). A locked
  book answers like an unknown one in the shelf, the reader, the search and for images.
- **Search** is a substring search in plain text per language, without markup and link targets.
- **Derivation version.** *Changed by [ADR-039](adr-039-plugins-and-content-packs-outside-the-app.md), once built: the check for
  "same version, other content" compares the content without this constant.*
  A constant goes into the hashes of pack, entry and section. Raising it lets the next import of
  an unchanged pack fill new derived fields.
- **Relay store.** `CompendiumEntry` gets no global id in the client, so its records belong to the query that loaded
  them. Locking or unlocking a book makes the whole store stale.
- **Entry pages.** `MonsterStatblock` and `SpellCard` are chosen by the view the plugin declares for the entry type
  ([ADR-046](adr-046-entry-views-from-the-plugin.md)); only for a plugin without views by the type and whether the data can be read as
  such. Everything else gets a generic view. The facts at the head of the description win over `data`, because they are
  localized.

## Status

Accepted

## Consequences

- *Changed by [ADR-039](adr-039-plugins-and-content-packs-outside-the-app.md), once built: the packs come from
  `lorewyrm.packs.dnd2024`. The facets come from the plugin ([ADR-040](adr-040-compendium-entries-with-layers.md)).*
  The shelf stays empty until `dnd-books` writes `books` into its packs.
- After the deploy the existing pack needs one upload, which fills the sort names. Until then entries sort by id.
- The book search scans the text. With many more books it needs a text index.
- A lock by another person reaches an open client with the next request that is not answered from its store, at the
  latest after a reload.
- Rolls in the compendium have no character, so they contain no modifier of one. The expression is shown with the roll.
