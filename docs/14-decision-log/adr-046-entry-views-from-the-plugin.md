# ADR-046: Entry views from the plugin

## Context

The spell card and the stat block read fixed keys of D&D from the `data` of an entry (`castingTime`, `ac`, `cr`). It was the only
place where the app knew the data of a rule system, so another system got such a view only if it used the same keys.

## Decision

- **The plugin declares the view, the app renders it.** `PluginPack.entryViews` (API 1.12) names per entry type a subtitle, facts,
  badges and scores, each with a label and a path into `data`. It is data like the sheet, not a hook: a list of cards needs no script
  call per entry.
- **Formats are a fixed list of the app** (`text`, `signed`, `fraction`, `flags`). In the schema `format` is an open string. An unknown
  format, a missing path or a value of another type shows nothing and breaks nothing. A view that finds no value at all leaves the entry as a plain one with its facets.
- **The layout follows the definition.** A view with `scores` looks like a stat block, one without like a card.
- **The head of the description still wins** over subtitle and facts of the view, because it is localized (ADR-010).
- **The server selects, the client interprets.** `CompendiumEntry.view` is the definition for the type of the entry, from the plugin
  version of the campaign, or the latest release without a campaign, the same rule as for the rarity. There is one interpreter, in
  TypeScript. The field has its own resolver, so agents do not get display definitions over MCP. The printed sheet and entries
  that exist only in the pack take the view from the pack of the character.
- **`listOnly`** marks what belongs in a one-line list but not on the card. The columns of the printed spell table belong to the app; it
  reads the facts `level`, `castingTime`, `range`, `duration` and the badges `concentration`, `ritual`, `material`.
- **The parsers stay as a fallback** for a plugin without a view for the type.
- **Values go through the conversion of measures** (ADR-044), labels do not.

## Status

Accepted

## Consequences

- A system gets cards and stat blocks with a few lines in its `pack.json`, for any entry type.
- A view reads scores only at the paths it names. The D&D view expects `abilities.<key>.score`; the fallback also read a bare number.
- A Studio with an older host API refuses a plugin for API 1.12 until it is updated, as with every new minor.
- A new format needs a new minor, so that a plugin does not rely on one the app does not know.
