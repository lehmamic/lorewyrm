# ADR-013: Custom stat blocks

## Context

Game masters write their own opponents, change a monster of the compendium, or turn one into a unique opponent
("One-Eye"). Encounters and NPCs need these stat blocks next to the compendium. The fields differ per rule system, and
no code of the app may know D&D (ADR-005).

## Decision

- **Own aggregate.** `Statblock` belongs to a campaign and is no article category: it has structured data, a base and
  its own rules. Only game masters see it (`ViewSecrets` to read, `EditContent` to write).
- **The rule plugin owns the fields.** `pack.json` declares them under `statblock` (id, label, widget, limits, options)
  and which compendium types can be used. The app renders the form and the server checks the data from this
  declaration. Two optional hooks of host API 1.4 do the rest: `readStatblock` turns a compendium entry into data,
  `describeStatblock` turns data into what is shown, with derived values such as XP and suggestions for skill bonuses.
  Derived values are never stored.
- **A copy is independent.** It holds all values and texts in the language of the copy and remembers only where it came
  from.
- **A unique opponent follows its base.** It references a compendium entry or another stat block of the campaign and
  stores only the fields that differ. A field is replaced as a whole, so a changed trait text no longer follows the
  base. There is one level of bases, which rules out cycles.
- **A missing base is no error.** When the base was deleted or its book is locked, the own values stay readable with a
  notice. An encounter with it is refused with a clear message, because a rating without the base would be wrong.
- **Encounters take both.** `EncounterOpponentInput` has either `entryId` or `statblockId`; the plugin gets the resolved
  data in the form it already knows.

## Status

Accepted

## Consequences

- A new rule system gets stat blocks with a declaration and two hooks, without a page or a handler of its own.
- **A copy stays readable after the book is locked again**, like a text the game master typed. A unique opponent loses
  the values of the base until the book is open again. Copying needs an open book.
- A change to a field in a plugin has to stay additive within a major: data that no longer fits is still shown, but the
  next save is refused.
- The copy reads the text of the entry. What the plugin does not recognise stays as text in the copy.
- The list resolves every base and calls the plugin once per stat block. That is fine for the dozens a campaign has.
- Stat blocks for a whole world, shared by its campaigns, are possible later with a wider scope.
