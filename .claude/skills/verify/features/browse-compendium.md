# Look something up in the compendium

A member of a campaign finds spells, monsters and rules, opens an entry, rolls from it and prints it as a card.

## Sub-features

- `compendium-search` finds by name, in every language of the entry.
- `compendium-filter` narrows by type and properties. The filter is in the address.
- `compendium-entry` shows an entry.
- `compendium-roll` rolls attack and damage.
- `compendium-print` prints the filtered list as cards, in English or German.

## How to get to it (user POV)

- Campaign, `Compendium` in `Campaign modes`, or the link on the overview.
- `Compendium` in the navigation `Tools` beside every page: see `use-tools-beside-the-page.md`.
- Command bar: `#` and a name, or `Go to compendium`.
- `Peek at <name>` in a row of the list.
- Without a campaign: `/compendium` or `Go to the compendium of all rule systems` in the command bar. Everyone finds the free rules there,
  administrators everything. `Books` on that page opens the free rules that have chapters: see `install-rule-system.md`.

## Driving it with verify.ts

Preconditions: a fresh launch. The book of the sample pack is locked, so before `unlock-books` or after it.

- **On a phone** the last entry type is reached as well.

```steps gm on web
signin
goto /
click link /^The Dimming Lamps/
click in navigation "Campaign modes" link "Compendium"
see text ="3 entries"
size 375 800
click in tablist "Entry types" last tab
see tabpanel /^Spells/
see text ="2 entries"
shot types-on-a-phone
click in tablist "Entry types" first tab
see tabpanel /^All/
size 1440 900
```

- **Search and filter.** An entry of the locked book is not found.

```steps gm
signin
click link /^The Dimming Lamps/
see h1 "The Dimming Lamps"
click in navigation "Campaign modes" link "Compendium"
see h1 "Compendium"
see text ="3 entries"
fill searchbox "Search the compendium" "Cave Toad"
see text "No entries found"
click button "Reset the search"
see link "Sample Rule"
click tab /^Spells/
see text ="2 entries"
click button "School"
click option /^Evocation/
see text ="1 entry"
see link "Ember Dart"
gone link "Frost Veil"
url "f.school=evocation"
reload
see text ="1 entry"
gone link "Frost Veil"
shot filtered
```

- **Print** the one that is left. The way back keeps the filter.

```steps gm
click link "Print cards"
see h1 "Print view"
see button ="Print"
see article "Ember Dart"
gone article "Frost Veil"
paper
click radio "Deutsch"
see article "Glutpfeil"
paper
shot cards
click radio "English"
click link "Back"
see h1 "Compendium"
url "f.school=evocation"
```

- **Open and roll.** A roll is not kept.

```steps gm
click link "Ember Dart"
see h1 "Ember Dart"
see text "You hurl a mote of fire"
see link "Print card"
click button "Roll Attack: 1d20"
text in main status /^Attack 1d20: \d+/
click button /^Roll Attack damage: 1d10/
text in main status /^Attack damage 1d10 fire: \d+/
shot rolled
reload
see h1 "Ember Dart"
see button "Roll Attack: 1d20"
gone text /^Attack damage 1d10 fire:/
```

- **Stored.** MCP finds the German name and hides the locked book as well.

```steps gm
mcp search_compendium {"systemId":"dnd-2024","search":"Glutpfeil"}
answer "Ember Dart"
mcp search_compendium {"systemId":"dnd-2024"}
answer "Sample Rule"
lacks "Cave Toad"
```

## Gotchas

- The compendium holds only the sample pack: 3 entries without the book, 5 with it. The free rules of D&D are
  still in the plugin pack and not in here, so there is no `Fire Bolt`. A plugin with its own `compendium/` is in `install-rule-system.md`.
- Filters such as `School` appear only after a type is chosen. They come from the D&D plugin, the pack only adds labels.
- Never click `Print`: it opens the dialog of the system.
- At most 200 cards are printed, and only spells and monsters.
