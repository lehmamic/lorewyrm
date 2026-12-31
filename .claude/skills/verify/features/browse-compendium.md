# Look something up in the compendium

A member of a campaign finds spells, monsters and rules, opens an entry, rolls from it and prints it as a card.

## Sub-features

- `compendium-search` finds by name, in every language of the entry.
- `compendium-filter` narrows by type and properties. The filter is in the address.
- `compendium-more` loads the next entries of a long list.
- `compendium-entry` shows an entry.
- `compendium-roll` rolls attack and damage.
- `compendium-print` prints the filtered list, or in a campaign one spell or monster with `Print card`, as cards, in English or German, on A4 or Letter.
- `compendium-order` lists one type under the groups of the rule system, in its order, with the facts of each entry. The journey is
  `actions-and-choices`.
- `compendium-unlisted` leaves unlisted entries out of the list until a search or filter. The journey is `follow-entry-relations`.

## How to get to it (user POV)

- Campaign, `Compendium` in `Campaign modes`, or the link on the overview.
- `Compendium` in the navigation `Tools` beside every page: see `use-tools-beside-the-page.md`.
- Command bar: `#` and a name, or `Go to compendium`.
- `Peek at <name>` in a row of the list.
- Without a campaign: `/compendium` or `Go to the compendium of all rule systems` in the command bar, with the choice
  `Rule system`. Everyone finds the free rules there,
  administrators everything, also with `Open the full compendium` in the `Administration`.
- The tab `Books`, in a campaign too, shows the readable books that have chapters: see `unlock-books.md`.

## Driving it with verify.ts

Preconditions: a fresh launch. The book of the sample pack is locked, so before `unlock-books` or after it.

- **On a phone** the last entry type is reached as well.

```steps gm on web
signin
goto /
click link /^The Dimming Lamps/
click in navigation "Campaign modes" link "Compendium"
see h1 "Compendium"
size 375 800
click in tablist "Entry types" tab /^Weapons/
see tabpanel /^Weapons/
shot types-on-a-phone
click in tablist "Entry types" first tab
see tabpanel /^All/
size 1440 900
```

- **Load more** adds the next entries to the list.

```steps gm
signin
goto /compendium
see text /^50 of /
click button "Load more"
see text /^100 of /
url "page=2"
```

- **Search and filter.** An entry of the locked book is not found. The compendium also holds the whole SRD, so each look is for an entry of
  the sample pack by its name.

```steps gm
signin
click link /^The Dimming Lamps/
see h1 "The Dimming Lamps"
click in navigation "Campaign modes" link "Compendium"
see h1 "Compendium"
fill searchbox "Search the compendium" "Cave Toad"
see text "No entries found"
click button "Reset the search"
value searchbox "Search the compendium" ""
gone text "No entries found"
fill searchbox "Search the compendium" "Sample Rule"
see link "Sample Rule"
click tab /^Spells/
fill searchbox "Search the compendium" "veil"
see link "Frost Veil"
see in row /^Frost Veil/ text "A veil of frost wraps around you. Open wording."
click button "School"
click option /^Evocation/
url "f.school=evocation"
gone link "Frost Veil"
fill searchbox "Search the compendium" "Ember Dart"
see link "Ember Dart"
see text ="1 entry"
reload
see text ="1 entry"
see link "Ember Dart"
see in row /^Ember Dart/ text "A dart of fire at one creature."
url "f.school=evocation"
shot filtered
```

- **Print** the one that is left. The way back keeps the filter.

```steps gm
click link "Print cards"
see h1 "Print view"
see button ="Print"
see article "Ember Dart"
gone article "Frost Veil"
paper 1 A4
click radio "Letter"
url "paper=letter"
reload
checked radio "Letter"
see article "Ember Dart"
paper 1 Letter
shot cards-letter
click radio "Deutsch"
see article "Glutpfeil"
paper 1 Letter
click radio "A4"
paper 1 A4
shot cards
graphql { myPreferences { paperFormat } }
answer /"paperFormat":\s*null/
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
mcp search_compendium {"systemId":"dnd-2024","search":"Sample Rule"}
answer "Sample Rule"
mcp search_compendium {"systemId":"dnd-2024","search":"Cave Toad"}
lacks "dnd-2024:monster:cave-toad"
```

## Gotchas

- The compendium holds the SRD of the D&D plugin, as in production, and the sample pack. Never count all entries or expect an empty list:
  search for an entry by its name first. `Ember Dart`, `Frost Veil` and `Sample Rule` are open, `Cave Toad` and `Keen Caster` are in the book.
- Filters such as `School` appear only after a type is chosen. They come from the D&D plugin, the pack only adds labels.
- Never click `Print`: it opens the dialog of the system.
- At most 200 cards are printed, and only spells and monsters.
