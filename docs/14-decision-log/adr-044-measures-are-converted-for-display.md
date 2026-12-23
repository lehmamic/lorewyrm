# ADR-044: Measures are converted for display

## Context

Rule data is imperial (`rangeFeet`, `speed`), English texts are imperial and German texts metric. The plugin writes "30 Fuß" even
where the German rule text beside it says "9 Meter". Users want one system everywhere, whatever language the text has.

## Decision

- **The system is a preference of the user** (`measurementSystem` in `UserPreferences`, [ADR-033](adr-033-user-preferences.md)).
  Without a choice the language decides: German metric, English imperial. A print follows its own language.
- **Only the display converts.** Stored data, rule values, packs, plugin input and edit fields keep the original.
- **One module converts strings**: `src/packages/shared/src/measures/`, used through `useMeasures()`. Almost every measure is part
  of a text, so structured values from the plugin would not be enough. It knows units, not rule systems.
- **The factors are those of the German D&D books**: 5 feet = 1.5 m, 1 mile = 1.6 km, 1 pound = 0.5 kg, 1 inch = 2.5 cm,
  1 ounce = 30 g.
- **It converts where texts of the plugin, the compendium and the books enter the UI**, not in `MarkdownText` or `useLocalize`.
  What users write as prose (articles, notes, character details, NPC texts, session logs) stays as it is. Stat blocks are converted, own ones too.
- **A number without a unit is never converted.** A plugin writes the unit into the text or, in parentheses, at the end of the
  label of a value (`Speed (ft.)`). The plugin API needs no extension.

## Status

Accepted

## Consequences

- A plugin that writes a measure without a unit shows it unconverted. `dnd-2024` 0.11.0 adds the unit to the range in weapon notes.
- Areas, volumes and temperatures are not converted, so a text can mix both systems. Neither are tables with the unit only in the
  header, the output for agents and MCP, and the book search, which searches the original text.
- Values that are no multiple in the other system are rounded.
- `convert-srd.test.ts` converts the whole SRD in both directions and fails when a measure is left over.
