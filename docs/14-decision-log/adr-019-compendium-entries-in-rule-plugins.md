# ADR-019: Compendium entries in rule plugins and licensed character options

## Context

A rule plugin calculated only with the entries of its own pack, a small set of classes, backgrounds and items. The
compendium has far more and richer options, but which of them are open depends on the campaign (ADR-008). A character must
be built from open options only, the values must follow the rules of those options in the browser and on the server, and
locked text must never reach a client.

## Decision

We will give the plugin the compendium entries that are open for the character, and check the license on every save.

- **Lookup order.** The open compendium entry first, then the plugin pack. An entry the compendium knows but that is
  locked is never offered from the pack. The pack is the fallback for systems and servers without a content pack.
- **Which campaign counts.** The current campaign of the character, never the one of the route. Without a campaign, or
  when the user cannot open it, only the freely licensed entries are open.
- **Rounds.** A plugin reads entries synchronously. Both hosts record the ids it asked for and did not get, load them in
  one query and call again, at most eight times. A plugin should ask for all ids it knows before it gives up on one.
- **Scope in the browser.** `RuleEntriesProvider` keeps the loaded entries per system, campaign, locale and pack, and
  passes them with each call (`PluginCallOptions.entries`). There is no cache on the plugin host, so entries of one
  campaign never appear in another.
- **License check on save.** `saveCharacterDraft` and `completeCharacterWorkflow` refuse every entry that is not open:
  owned entries with their children, picks and the owners of choice keys. While a draft is saved,
  entries already in the finished state are not checked again, so locked options can be replaced one after the other.
  Completing a workflow checks all of them. A character with a locked option keeps its stored values ([ADR-020](adr-020-play-values-and-stored-calculation.md)).
- **Rules stay in the plugin.** The app knows entries, choices and grants. What a pick means, which options are left and
  whether a step is complete is decided by `options` and `validateStep`. `traceEntries` in `@dm-tool/system-api` tells
  where an entry of a character comes from.

## Status

Accepted

## Consequences

- The same plugin code runs with the pack, with the free rules and with licensed books, in both hosts.
- `validateChoices` and `validateStep` check rules, not licenses. The license has one place, `ICompendiumSourceAccess`.
- The first calculation of a character needs several requests. Later ones are answered from the loaded entries.
- The plugin recognises a few features, such as Unarmored Defense, by their entry id. A renamed id in the content pack
  removes the bonus silently.
- Rolled ability scores come from the browser. The server checks that they fit the stored rolls, not that the dice were
  honest.
- Books revoked during creation block saving until the player chooses another option; the step names the locked one.
  The picks that came with the locked option are dropped with it.
