# Follow the relationships of a compendium entry

Every compendium entry says what it belongs to and what belongs to it, with names that lead there. Entries of books that are not unlocked never show
up, not in a name, a filter option or a count.

## Sub-features

- `relation-names` names them on the entry page and in the side bar, with links.
- `relation-all` leads from a long relationship to the filtered list.
- `relation-column` shows the most important one in a column of the list.
- `relation-filter` filters by the name of an entry, also an entry with several of them.
- `relation-popover` shows them in the popover of a link.
- `relation-print` prints them as plain text.
- `relation-locked` leaves out everything of a locked book, and counts it once the book is unlocked.
- `relation-unlisted` keeps unlisted entries out of the list and its counts, and shows them by search, by filter and from their collective entry.

## How to get to it (user POV)

- An entry page in the `Compendium`, and an entry opened beside the page.
- The list of the compendium with a chosen type: a column, and a filter.
- The popover of a link to an entry, and in a campaign `Print card` of a spell or a monster and `Print cards` of their list.

## Driving it with verify.ts

Preconditions: none. It installs the test plugin `glass-orchard` and a content pack with a locked book.

- **A rule system with relationships,** and a campaign of it. The popover needs a text that names a charm.

```steps admin
http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/glass-orchard
answer /"status": "(imported|updated|unchanged)"/
http POST /admin/packages @tooling/verify/fixtures/content-packs/glass-orchard-almanac
answer /"status": "(imported|updated|unchanged)"/
```

```steps gm
graphql mutation { createCampaign(input: { newWorld: { kind: OWN, name: "Orchard Vale", appearance: { color: TEAL } }, kind: CAMPAIGN, name: "Under glass", pitch: "Ask for Honey Light.", ruleSystemId: "glass-orchard", startLevel: 1, party: { plannedPlayers: [] }, rhythm: { kind: BY_ARRANGEMENT, slots: [] }, appearance: { color: AMBER } }) { campaign { id world { worldId } } errors { ... on Error { message } } } }
keep orchard createCampaign campaign id
keep vale createCampaign campaign world worldId
```

- **Names and links.** The charm names its crafts and its season once, the craft beside it names its paths.

```steps gm
signin
goto /campaigns/<orchard>/compendium/entries/glass-orchard%3Aspell%3Ahoney-light
see h1 "Honey Light"
see in main in list "Crafts" link "Grafter"
see in main in list "Crafts" link "Beekeeper"
gone in main in list "Crafts" text "Lamplighter"
see in main in list "Season" text "Spring"
see in main text ="Season"
shot charm
click in main in list "Crafts" link "Grafter"
see in complementary "Tool: Details" in list "Paths" link "Espalier"
see in complementary "Tool: Details" in list "Paths" link "Rootstock"
gone in complementary "Tool: Details" text "Moon Graft"
see in complementary "Tool: Details" link "Show all 14: Charms"
shot craft-beside
```

- **All of them.** The list is filtered by the craft, shows the crafts in a column and finds an entry with two of them by each.

```steps gm
click in complementary "Tool: Details" link "Show all 14: Charms"
url "type=spell"
see in main text "14 entries"
see columnheader "Crafts"
text row /Honey Light/ "Grafter, Beekeeper"
shot list-column
click button "Crafts"
click option /^Beekeeper/
see in main text "2 entries"
see link "Honey Light"
reload
see in main text "2 entries"
click button "Crafts"
click option /^Grafter/
see in main text "14 entries"
see link "Honey Light"
```

- **Unlisted entries** are not in the list or its counts. Search, a filter and the collective entry show them.

```steps gm
goto /campaigns/<orchard>/compendium
click tab "Lanterns 2"
url "type=lantern"
see in main text ="2 entries"
see link ="Orchard Lantern"
see link ="Cellar Lantern"
gone link /^Orchard Lantern \+/
shot lanterns-listed
fill searchbox "Search the compendium" "lantern +"
see in main text ="3 entries"
see link ="Orchard Lantern +1"
fill searchbox "Search the compendium" ""
see in main text ="2 entries"
click button "Glow"
click option /^Moss/
url "f.glow=moss"
see link ="Orchard Lantern +2"
see link ="Cellar Lantern"
reload
see link ="Orchard Lantern +2"
shot lanterns-filtered
goto /campaigns/<orchard>/compendium/entries/glass-orchard%3Alantern%3Aorchard-lantern
see h1 "Orchard Lantern"
click in main in list "Variants" link "Orchard Lantern +1"
see in complementary "Tool: Details" in list "Base" link "Orchard Lantern"
shot lantern-variant
goto /campaigns/<orchard>
click in navigation "Tools" button "Compendium"
click in complementary "Tool: Compendium" combobox "Entry type"
click option "Lanterns (2)"
see in complementary "Tool: Compendium" button /^Cellar Lantern/
gone in complementary "Tool: Compendium" button /^Orchard Lantern \+/
shot lanterns-beside
click in navigation "Tools" button "Compendium"
gone complementary "Tool: Compendium"
```

- **Print** has plain text.

```steps gm
goto /campaigns/<orchard>/compendium/entries/glass-orchard%3Aspell%3Ahoney-light
click link "Print card"
see h1 "Print view"
text article "Honey Light" "Grafter, Beekeeper"
gone in article "Honey Light" link "Grafter"
paper 1
shot print
```

- **The popover of a link.**

```steps gm
goto /campaigns/<orchard>
hover link ="Honey Light"
see in list "Crafts" link "Beekeeper"
shot popover
```

- **A phone, dark and German.**

```steps gm
size 390 844
goto /campaigns/<orchard>/compendium/entries/glass-orchard%3Aspell%3Ahoney-light
see in main in list "Crafts" link "Grafter"
unscrolled main
shot charm-phone
goto /campaigns/<orchard>/compendium?type=spell
see link "Honey Light"
unscrolled in main table
shot list-phone
size 1440 900
goto /settings/appearance
click radio "Dark"
settle
goto /campaigns/<orchard>/compendium/entries/glass-orchard%3Aspell%3Ahoney-light
see in main in list "Crafts" link "Grafter"
shot charm-dark
goto /settings/appearance
click radio "Light"
click combobox "Language"
click option "Deutsch"
see h1 "Einstellungen"
settle
goto /campaigns/<orchard>/compendium/entries/glass-orchard%3Acraft%3Agrafter
see in main in list "Pfade" link "Spalier"
see in main link "Alle 14 anzeigen: Zauberwerke"
shot craft-german
goto /settings/appearance
click combobox "Sprache"
click option "English"
see h1 "Settings"
settle
```

- **Nothing of the locked book,** also over the API.

```steps gm
graphql { compendiumEntriesByIds(ids: ["glass-orchard:craft:grafter", "glass-orchard:spell:honey-light"], campaignId: "<orchard>") { relations { label totalCount values { label } } } compendiumFilters(systemId: "glass-orchard", campaignId: "<orchard>", type: "spell") { facets { values { label count } } } }
answer /"totalCount": 14/
lacks "Lamplighter"
lacks "Moon Graft"
```

- **Assign and unlock the book.** Names and counts grow.

```steps admin
signin
click in navigation "Areas" link "Administration"
click link "The Orchard Almanac"
click button "Show everyone"
click in group "Greta Gamemaster" switch "The Orchard Almanac"
settle
```

```steps gm
goto /campaigns/<orchard>/settings
click in region "Books" switch "The Orchard Almanac"
settle
goto /campaigns/<orchard>/compendium/entries/glass-orchard%3Aspell%3Ahoney-light
see in main in list "Crafts" link "Lamplighter"
goto /campaigns/<orchard>/compendium/entries/glass-orchard%3Acraft%3Agrafter
see in main in list "Paths" link "Moon Graft"
see in main link "Show all 15: Charms"
shot craft-unlocked
```

- **Without the book** the player sees the smaller count, also outside a campaign.

```steps player
signin
goto /compendium/entries/glass-orchard%3Acraft%3Agrafter?system=glass-orchard
see in main in list "Paths" button "Espalier"
gone text "Moon Graft"
click in main link "Show all 14: Charms"
url "system=glass-orchard"
see in main text "14 entries"
gone link "Night Pollen"
shot without-book
```

- **The start state again:** no campaign or world, and the book assigned to nobody.

```steps admin
goto /admin/books/glass-orchard%3Aorchard-almanac
click in group "Greta Gamemaster" switch "The Orchard Almanac"
see first text "Revoked The Orchard Almanac from Greta Gamemaster"
settle
```

```steps gm
graphql mutation { deleteCampaign(input: { id: "<orchard>" }) { errors { ... on Error { message } } } }
graphql mutation { deleteWorld(input: { id: "<vale>" }) { errors { ... on Error { message } } } }
```

## Gotchas

- A relationship with more than 12 entries is not named, it leads to the list. Where the list would not show the same, such as beside an editor, the
  count is plain text.
- The column is there only with a chosen type.
- The type tabs say `Charms`: the rule system names its entry types. A craft calls the spells that name it `Charms` too.
- Not driven: the `+n` of a shortened popover, no entry of the fixture names more than three. A test of the app covers it.
