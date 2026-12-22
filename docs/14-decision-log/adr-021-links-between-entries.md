# ADR-021: Links between entries

## Context

Texts mention articles, NPCs, characters, stat blocks and compendium entries by name. A reader should get from a mention
to the entry without the author setting every link by hand. Some entries are in locked books or are secret, and names
can be ambiguous or ordinary words.

## Decision

We will link mentions while rendering, from an index of names that the server has already filtered.

- **Stored or computed.** A link an author sets with `@` or `[[` is stored as `[Name](ref:<kind>:<id>)` and survives a
  rename of the entry. An automatic link is never stored; it follows the names of today. Links `entry:<id>` in book texts
  keep working.
- **The server decides what exists.** `Campaign.linkTargets`, `World.linkTargets` and `Campaign.compendiumLinkTargets`
  return only what the caller may open. Locked entries go through `ICompendiumSourceAccess` and never reach the client.
  A `ref:` that is not in the index is shown as plain text.
- **The client decides where a link fits.** `canLink` is the one predicate. A text of a world links only to articles of
  the world, because worlds are usually independent of a rule system. A text of a campaign links to the campaign, its
  world and its system. An entry never links to itself.
- **Exact matching, as in the prototype.** Names and aliases of at least four letters, case-sensitive, whole words, not
  on the stop list, longest name first, with an optional ending `s`, `es`, `e`, `en` or `n`. NPCs and characters are also
  found by their first name. Only the first mention in a text is linked, never in headings, code, links or images.
- **Aliases** belong to articles and characters, at most 20 each. They cover the names the rules miss.
- **Short version on demand.** The index holds names only. The hover card and the tool Details ([ADR-037](adr-037-tool-panel.md)) load their entry with a
  Relay query when they open. The card also opens on keyboard focus.

## Status

Accepted

## Consequences

- The optional ending has side effects: "Adrian" links to an entry "Adria", unless an entry "Adrian" exists.
- Misspelled names are not found. An alias helps.
- The index of a campaign is loaded with the app shell. It is small (names only), but grows with the unlocked books.
- The names of articles are loaded again on navigation, so a new article of another game master appears a little later.
- Session notes and log texts are not covered yet. Backlinks exist only for NPCs ("Appears in",
  [ADR-017](adr-017-npcs-are-articles.md)).
