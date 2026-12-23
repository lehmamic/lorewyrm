# ADR-019: Compendium entries in rule plugins and licensed character options

## Context

A rule plugin calculated only with the entries of its own pack, a small set of classes, backgrounds and items. The
compendium has far more and richer options, but which of them are open depends on the campaign and the user (ADR-008).
Every player must have the whole free rules without any content pack, and the full content of the assigned books on top. A character must
be built from open options only, the values must follow the rules of those options in the browser and on the server, and
locked text must never reach a client.

## Decision

We will give the plugin the compendium entries that are open for the character, and check the license on every save.

- **Lookup order.** *Changed by [ADR-040](adr-040-compendium-entries-with-layers.md): a plugin can bring the SRD as an open layer of the
  compendium, and its pack is the fallback for plugin versions that hold the SRD there.* This order applies to every plugin call, also
  for stat blocks, the difficulty and rolls. What a whole campaign sees is calculated only with the books unlocked in it.
  The open compendium entry first, then the plugin pack. An entry the compendium knows but that is
  locked is never offered from the pack. An option that is in both appears once, with the content of the book.
- **The pack holds the whole SRD.** *Superseded by [ADR-040](adr-040-compendium-entries-with-layers.md), once built: the SRD entries are
  maintained in the plugin repository and ship as the compendium pack `dnd-2024-srd`, not in the plugin pack.*
  The D&D 2024 plugin ships every class, subclass, species, background, feat, spell,
  item, magic item and beast of the SRD 5.2.1 in English and German, with the attribution CC BY 4.0 asks for.
  `tooling/extract-srd.ts` writes them from the content pack to `src/systems/dnd-2024/srd/`. It takes only entries marked
  as SRD and only their SRD text. Texts without a German SRD version stay English and are listed in `untranslated.json`.
- **Which books count.** The books unlocked in the current campaign of the character (never the one of the route), plus
  the books assigned to the user who asks, also without a campaign (`includeOwnBooks`). Another person's character shows
  a game master only what is open for the game master.
- **Delivery of the pack.** *Changed by [ADR-040](adr-040-compendium-entries-with-layers.md), once built: the plugin pack no longer holds the
  SRD and gets small.* The pack is too large for every page query. Clients load it with one query of its own per
  plugin version and keep it; `/graphql` answers are compressed. The server keeps the parsed pack in memory.
- **Rounds.** A plugin reads entries synchronously. Both hosts record the ids it asked for and did not get, load them in
  one query and call again, at most eight times. A plugin should ask for all ids it knows before it gives up on one.
- **Scope in the browser.** `RuleEntriesProvider` keeps the loaded entries per system, campaign, locale and pack, and
  passes them with each call (`PluginCallOptions.entries`). There is no cache on the plugin host, so entries of one
  campaign never appear in another.
- **License check on save.** `saveCharacterDraft` and `completeCharacterWorkflow` refuse every entry that is not open:
  owned entries with their children, picks and the owners of choice keys. While a draft is saved,
  entries already in the finished state are not checked again, so locked options can be replaced one after the other.
  Completing a workflow checks all of them. A character with a locked option keeps its stored values ([ADR-022](adr-022-play-values-and-stored-calculation.md)).
- **Rules stay in the plugin.** The app knows entries, choices and grants. What a pick means, which options are left and
  whether a step is complete is decided by `options` and `validateStep`. `traceEntries` in `@lorewyrm/plugin-api` tells
  where an entry of a character comes from.

## Status

Accepted

## Consequences

- A character can be made and played to level 20 without a content pack. Tests compare the pack with the SRD list and play
  every class and subclass; `lorewyrm pack check-options` does the same with a real content pack.
- *Superseded by [ADR-039](adr-039-plugins-and-content-packs-outside-the-app.md), once built: it starts in the
  plugin repository.*
  A change of the SRD data starts in `dnd-books` and needs a new run of `extract-srd.ts` and a new plugin version.
- The same plugin code runs with the pack, with the free rules and with licensed books, in both hosts.
- `validateChoices` and `validateStep` check rules, not licenses. The license has one place, `ICompendiumSourceAccess`.
- The first calculation of a character needs several requests. Later ones are answered from the loaded entries.
- *Changed by [ADR-042](adr-042-migration-and-cleanup-of-plugin-data.md), once built: a renamed entry names its old id in
  `replaces`.*
  The plugin recognises a few features, such as Unarmored Defense, by their entry id. A renamed id in the content pack
  removes the bonus silently.
- Rolled ability scores come from the browser. The server checks that they fit the stored rolls, not that the dice were
  honest.
- Books revoked during creation block saving until the player chooses another option; the step names the locked one.
  The picks that came with the locked option are dropped with it.
