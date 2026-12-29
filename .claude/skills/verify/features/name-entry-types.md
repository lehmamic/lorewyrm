# Name the entry types of a rule system

A rule system says what its kinds of entries are called, in English and German, which icon they have and in which order they stand. The compendium,
the side bar, the search and the administration use these names. A rule system that says nothing looks as before.

## Sub-features

- `type-tabs` names and orders the tabs of the compendium.
- `type-entry` names the type on the entry page and in the list.
- `type-side` names the types in the side bar.
- `type-search` names the type of a result of the command bar.
- `type-admin` counts the entries of a content pack per type.
- `type-fallback` shows a type without a name by its id.

## How to get to it (user POV)

- The tabs, the list and the entry pages of the `Compendium`, and the compendium beside a page.
- The command bar in a campaign.
- `Extensions` in the `Administration`, then the page of a content pack.
- The tabs of the shop while a character is created, the headings in pickers of entries, and the suggestions for a link in a text.

## Driving it with verify.ts

Preconditions: none. It installs the test plugin `glass-orchard` and a content pack of a book, and works in a campaign of its own.

- **A rule system that names its types,** and a campaign of it.

```steps admin
http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/glass-orchard
answer /"status": "(imported|updated|unchanged)"/
http POST /admin/packages @tooling/verify/fixtures/content-packs/glass-orchard-almanac
answer /"status": "(imported|updated|unchanged)"/
```

```steps gm
graphql mutation { createCampaign(input: { newWorld: { kind: OWN, name: "Frost Orchard", appearance: { color: TEAL } }, kind: CAMPAIGN, name: "Named glass", ruleSystemId: "glass-orchard", startLevel: 1, party: { plannedPlayers: [] }, rhythm: { kind: BY_ARRANGEMENT, slots: [] }, appearance: { color: AMBER } }) { campaign { id world { worldId } } errors { ... on Error { message } } } }
keep named createCampaign campaign id
keep frost createCampaign campaign world worldId
```

- **Tabs, list and entry page.**

```steps gm
signin
goto /campaigns/<named>/compendium?q=Bellows
see tab /^Charms/
see tab /^Paths/
see tab /^Frost engines/
see tab /^Crafts/
text row /Rime Bellows/ "Frost engine"
shot tabs
click link "Rime Bellows"
see h1 "Rime Bellows"
see in main text ="Frost engine"
shot entry
```

- **The side bar.**

```steps gm
goto /campaigns/<named>?tool=compendium
see in complementary "Tool: Compendium" button "Rime Bellows Frost engine"
click in complementary "Tool: Compendium" combobox "Entry type"
see option /^Frost engines/
click option /^Charms/
gone in complementary "Tool: Compendium" button /^Rime Bellows/
see in complementary "Tool: Compendium" button /^Honey Light/
shot side-bar
click in complementary "Tool: Compendium" button ="Close"
```

- **The command bar.**

```steps gm
goto /campaigns/<named>
see h1 "Named glass"
press "ControlOrMeta+p"
see dialog "Command bar"
type "#bellows"
see in dialog "Command bar" option /Rime Bellows.*Frost engine/
press Escape
```

- **Content packs** count per type. A type the plugin does not name is shown by its id.

```steps admin
signin
goto /admin/extensions/packs/glass-orchard-srd
see text "Frost engines 2"
goto /admin/extensions/packs/glass-orchard-almanac
see text "Weather sign 1"
shot packs
```

- **A phone, German.**

```steps admin
size 390 844
goto /admin/extensions/packs/glass-orchard-srd
see text "Frost engines 2"
shot packs-phone
page /admin/extensions/packs/glass-orchard-srd
size 1440 900
```

```steps gm
goto /settings/appearance
click combobox "Language"
click option "Deutsch"
see h1 "Einstellungen"
settle
goto /campaigns/<named>/compendium?q=Reifbalg
see tab /^Zauberwerke/
see tab /^Frostmaschinen/
text row /Reifbalg/ "Frostmaschine"
shot tabs-german
goto /settings/appearance
click combobox "Sprache"
click option "English"
see h1 "Settings"
settle
```

- **The start state again.**

```steps gm
graphql mutation { deleteCampaign(input: { id: "<named>" }) { errors { ... on Error { message } } } }
graphql mutation { deleteWorld(input: { id: "<frost>" }) { errors { ... on Error { message } } } }
```

## Gotchas

- With a chosen type the list has no type column, so the steps search instead.
- A rule system without names, such as D&D here, shows the names the app knows.
- The book of the almanac is assigned to nobody, so its entries show only in the counts of the administration.
- Not driven: the icons, the popover of a link and the title of a printed list. Tests of the app cover them. Also not driven: the names in
  the shop, in pickers and in the suggestions for a link.
