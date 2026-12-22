# ADR-036: Rarity of entries

## Context

Many rule systems grade their items by rarity. D&D keeps it in the `data` of an entry, which the app must not read. The
rarity should be visible at a glance in every system, in the same colors.

## Decision

- **The plugin declares the scale, the platform owns the colors.** `PluginPack.rarity` (API 1.11) names the key in the
  `data` of an entry and maps its values to a level from 1 to 6 and a localized name. It is data, not a hook: a list of
  entries needs no script call per row.
- **The lowest level of a list counts.** Unknown values are ignored. An entry without a known value has no rarity and
  looks as before.
- **The server resolves it for compendium entries** (`CompendiumEntry.rarity`), from the plugin version of the campaign, or
  the latest one without a campaign. A locked entry has no rarity, because its `data` is closed.
- **The client resolves it for the character sheet** with `rarityOf` from `@lorewyrm/plugin-api`, because the sheet has the
  pack and also shows entries that exist only there. `fixtures/rarity-cases.json` runs in both test suites and keeps the two
  implementations equal.
- **Never color alone.** `RarityBadge` always carries the name, `RarityName` colors the name of the item. The tokens
  `--rarity-1` to `--rarity-6` reach 4.5:1 as text and on the badge in both themes; a test checks it. The badge does not
  belong on `--surface-3`.
- **Print shows the name as text**, without color.

## Status

Accepted

## Consequences

- A system gets rarity colors with a few lines in its `pack.json`, and content packs need no change if they use the same
  values.
- A Studio with an older host API refuses a plugin for API 1.11 until it is updated, as with every new minor.
- A facet for the same key can show the rarity a second time in the compendium.
