# Use the spells of a character

A rule system can show a list of entries, such as spells, as one table per level: rolls to click, origin, time, range, effect and notes. The
limited uses of a level stand beside its heading and are marked off there. Choices that change at a rest have their pencil above the tables.

## Sub-features

- `spells-values` shows modifier, attack and difficulty above the tables, the attack to roll, attack and difficulty to change by hand.
- `spells-table` shows a table per group with the same columns, a dash without dice, and every damage roll of an entry.
- `spells-roll` rolls hit and effect on the device. A difficulty is a text.
- `spells-marks` explains a mark at the name and in the notes, with the card of its entry or the text of the rule system.
- `spells-uses` marks off a use at the heading, keeps it after a reload, and a rest gives back only what it should.
- `spells-once` shows a use of a group in no other list of the sheet, and a group with uses but without entries with a hint.
- `spells-filter` filters by group and by mark, with the choice in the address.
- `spells-pencil` changes the choice of the table in the dialog, over all steps of the progression, and the tab of the features does not have it.
- `spells-narrow` stacks the rows on a phone, without sideways scroll at 320 px and with targets for a finger.
- `spells-read-only` shows a reader the tables without pencil and without anything to mark off.

## How to get to it (user POV)

- The page of a character: the tab that the rule system gives its spells, here `Verses`.
- The side panel of a character during a running session, without anything to change.
- After a rest: the offer above the sheet opens the verses together with the other choices of their feature.
- `lorewyrm plugin preview`, which shows the same sheet.

## Driving it with verify.ts

Preconditions: none. It installs the invented rule system `ember-choir` and creates a world and a campaign of its own.

- **Install** the rule system, with a campaign and an invitation for the player.

```steps admin
http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/ember-choir
answer /"status": "(imported|updated|unchanged)"/
```

```steps gm
mcp create_world {"kind":"Own","name":"Soothollow"}
keep hollow id
mcp create_campaign {"worldId":"<hollow>","name":"The Winter Fires","ruleSystemId":"ember-choir"}
keep fires id
mcp invite_to_campaign {"campaignId":"<fires>","email":"player@verify.example","locale":"en"}
graphql { myCampaigns { id name } }
keep winter myCampaigns "The Winter Fires" id
```

- **A character** of the player on level 1. The level up adds a verse of the second step.

```steps player
signin
size 1440 900
goto /
click button "Accept the invitation to The Winter Fires"
see h1 "The Winter Fires"
graphql mutation { startCharacter(input: { campaignId: "<winter>", workflowId: "create" }) { character { id } errors { ... on Error { message } } } }
keep vesna startCharacter character id
graphql mutation($state: String!) { saveCharacterDraft(input: { id: "<vesna>", stepId: "review", state: $state, name: "Vesna Emberlode" }) { errors { ... on Error { message } } } } variables {"state":"{\"systemId\":\"ember-choir\",\"level\":1,\"values\":{\"voice\":3,\"grit\":1},\"choices\":{\"ember-choir:calling:cantor#hums\":{\"entries\":[\"ember-choir:verse:ember-spark\"]},\"ember-choir:calling:cantor#token\":{\"entries\":[\"ember-choir:token:wool-scarf\"]},\"ember-choir:calling:cantor#verses-first\":{\"entries\":[\"ember-choir:verse:kindling-call\",\"ember-choir:verse:mending-refrain\"]}},\"entries\":[{\"id\":\"ember-choir:calling:cantor\"}]}"}
graphql mutation { completeCharacterWorkflow(input: { id: "<vesna>", locale: "en" }) { errors { ... on Error { message } } } }
answer /"errors":\s*null/
goto /campaigns/<winter>/characters/<vesna>
see h1 "Vesna Emberlode"
click button "Level up"
see h2 "New verses"
click in last group "Verses" radio /^Five bells/
click button "Next"
see h2 "Review"
click button "Finish"
see rowheader /^Five bells/
```

- **Values on top** and the attack. A change by hand shows that it is one and reaches the rolls of the verses.

```steps player
text region "Singing" /Modifier\s*\+3 \(VOX\)/
text region "Singing" /Gift modifier\s*\+1 \(GRIT\)/
settle
network
click button ="Roll Verse attack: 1d20+5"
see first text /Verse attack 1d20\+5: \d+/
network none
click button "Change Verse difficulty"
fill spinbutton "Verse difficulty" "15"
click button ="Save"
text region "Singing" "Changed by hand"
text row /^Five bells/ "DC 15 Grit"
text row /^Candle song Action/ "DC 11 Grit"
```

- **Tables.** One per group, with the same columns at the same place. A verse without dice shows a dash, five damage rolls stand side by side.

```steps player
text row /^Ember spark/ /Cantor[\s\S]*Action[\s\S]*60 ft\.[\s\S]*\+5[\s\S]*1d8[\s\S]*Instant · One voice, Carrying/
text row /^Hearth song/ /Cantor · Level 1 · always ready[\s\S]*Touch[\s\S]*—[\s\S]*1 hour/
gone in row /^Hearth song/ button /^Roll/
text row /^Five bells/ /1d4\s*\+\s*1d4\s*\+\s*1d4\s*or\s*1d6\s*Outdoors\s*\+\s*1d4/
text row /^Candle song Action/ "Hearth gift"
see button ="Roll Kindling call, Attack: 1d20+5"
text row /^Saving throw/ "DC 15 Grit"
gone button /^Roll Kindling call, Saving throw:/
unbroken in rowheader /^Five bells/ button ="Five bells over the drowned harbour"
flush in table ="Hums" columnheader "Notes" in table ="2nd verse" columnheader "Notes"
flush in table ="1st verse" columnheader "Effect" in table ="2nd verse" columnheader "Effect"
aligned h3 "1st verse" in region "1st verse" text ="Breaths"
aligned in region "1st verse" text ="Breaths" in region "1st verse" text ="Hummed breath"
text region "3rd verse" /1 of 1 left[\s\S]*Nothing here yet/
unscrolled main
axe main
size 1440 1900
shot wide
size 1440 900
```

- **Short words in metric units.** The ranges are short then, and no longer value in the column makes room for them.

```steps player
goto /settings/appearance
click radio "Metric"
settle
goto /campaigns/<winter>/characters/<vesna>
text row /^Ember spark/ "18 m"
unbroken in row /^Hearth song/ cell "Touch"
unbroken in row /^Hearth song/ cell "Action"
size 1024 900
settle
unscrolled main
unbroken in row /^Hearth song/ cell "Touch"
unbroken in row /^Hearth song/ cell "Action"
size 1440 900
goto /settings/appearance
click radio "Imperial"
settle
goto /campaigns/<winter>/characters/<vesna>
text row /^Ember spark/ "60 ft."
```

- **Rolls** of a verse, by keyboard too. Nothing is asked of the server.

```steps player
settle
network
click button ="Roll Kindling call, Attack: 1d20+5"
see first text /Kindling call, Attack 1d20\+5: \d+/
click button "Roll Kindling call, Attack, Effect: 2d6"
see first text /Kindling call, Attack, Effect 2d6: \d+/
focus button "Roll Mending refrain, Effect: 2d4"
press "Enter"
see first text /Mending refrain, Effect 2d4: \d+/
click button "Roll Five bells over the drowned harbour, Alternative effect Outdoors: 1d6"
see first text /Alternative effect Outdoors 1d6: \d+/
network none
```

- **Marks** are a star at the name and a word in the notes: the text of the rule system, or the card of an entry.

```steps player
click button "Mark of Five bells over the drowned harbour: Held"
text dialog "Held" "Ends when you stop singing it"
shot mark
press "Escape"
gone dialog "Held"
focused button "Mark of Five bells over the drowned harbour: Held"
click in row /^Five bells/ button ="Held"
text dialog "Held" "Ends when you stop singing it"
press "Escape"
gone dialog "Held"
hover in row /^Ember spark/ button ="Carrying"
see text "The verse is heard through walls and closed doors."
press "Escape"
hover in row /^Ember spark/ button ="Ember spark"
see text "A short note throws a spark at one target."
press "Escape"
```

- **Uses** at the heading: stored, still spent after a reload, and in no other list. A breather gives back one of the two, the night both.

```steps player
gone region "Breaths"
gone in region "Stores" checkbox "Breaths: use 1"
see in region "Stores" checkbox "Honey lozenges: use 1"
click in region "1st verse" checkbox "Breaths: use 1"
focused in region "1st verse" checkbox "Breaths: use 1"
click in region "1st verse" checkbox "Hummed breath: use 1"
click in region "3rd verse" checkbox "Last breath: use 1"
click in row /^Candle song: / checkbox "Candle song: use 1"
see in region "1st verse" group "Breaths: 2 of 3 left · Night's rest"
settle
reload
checked in region "1st verse" checkbox "Breaths: use 1"
unchecked in region "1st verse" checkbox "Breaths: use 2"
checked in region "1st verse" checkbox "Hummed breath: use 1"
checked in region "3rd verse" checkbox "Last breath: use 1"
checked in region "Stores" checkbox "Candle song: use 1"
graphql { character(id: "<vesna>") { play } }
answer /breaths\.first\\":\s*1/
click button "Breather"
unchecked in region "1st verse" checkbox "Hummed breath: use 1"
unchecked in region "Stores" checkbox "Candle song: use 1"
checked in region "1st verse" checkbox "Breaths: use 1"
click button "Night's rest"
unchecked in region "1st verse" checkbox "Breaths: use 1"
unchecked in region "3rd verse" checkbox "Last breath: use 1"
see text "You can change these choices after: Night's rest"
click button "Keep Songbook"
settle
reload
unchecked in region "1st verse" checkbox "Breaths: use 1"
```

- **Filter** by group and by mark. The address keeps it, and an unknown value shows all.

```steps player
text radiogroup "Filter Verses" /^All\s*Hums\s*1st verse\s*2nd verse\s*3rd verse\s*Carrying\s*Held$/
click radio "2nd verse"
url "entries=verse-2"
see h3 "2nd verse"
gone h3 "1st verse"
reload
checked radio "2nd verse"
gone h3 "Hums"
click radio "Carrying"
url "entries=_mark-loud"
reload
checked radio "Carrying"
see rowheader /^Ember spark/
see rowheader /^Five bells/
see in region "2nd verse" checkbox "Deep breaths: use 1"
gone rowheader /^Candle song/
gone h3 "1st verse"
shot filter
goto /campaigns/<winter>/characters/<vesna>?entries=nothing
checked radio "All"
see h3 "1st verse"
```

- **The pencil** opens the choices of the table over both steps, not the token of the same feature. Saving changes the table, undo takes it back.

```steps player
click button ="Change Verses"
see dialog "Change Verses"
gone in dialog "Change Verses" radio /^Wool scarf/
gone in dialog "Change Verses" radio /^Low hum/
click in dialog "Change Verses" checkbox /^Mending refrain/
click in dialog "Change Verses" checkbox /^Quiet watch/
axe dialog "Change Verses"
shot dialog
click in dialog "Change Verses" button "Save"
gone dialog "Change Verses"
see rowheader /^Quiet watch/
gone rowheader /^Mending refrain/
focused button ="Change Verses"
click button "Undo"
see rowheader /^Mending refrain/
click button ="Change Verses"
click in dialog "Change Verses" checkbox /^Mending refrain/
click in dialog "Change Verses" checkbox /^Quiet watch/
click in dialog "Change Verses" button "Save"
gone dialog "Change Verses"
settle
reload
see rowheader /^Quiet watch/
gone rowheader /^Mending refrain/
graphql { character(id: "<vesna>") { state } }
answer "ember-choir:verse:quiet-watch"
click tab "Features"
see button ="Change Token"
see listitem /^Songbook/
gone button ="Change Verses"
gone text "Quiet watch"
shot features
click tab "Verses"
```

- **Every width.** From columns to stacked rows: name and time, then the rolls, then range and notes.

```steps player
size 1024 1900
settle
unscrolled main
shot medium
size 768 2200
settle
unscrolled main
above in row /^Kindling call/ cell "Action" button "Roll Kindling call, Attack: 1d20+5"
shot stacked
touch on
size 390 2900
settle
unscrolled main
aligned rowheader ="Saving throw" button "Roll Kindling call, Saving throw, Effect: 1d6"
above button "Roll Kindling call, Saving throw, Effect: 1d6" in row /^Kindling call/ cell "90 ft."
above h3 "1st verse" in region "1st verse" text ="Breaths"
tappable radio "2nd verse"
tappable button ="Change Verses"
tappable in region "1st verse" checkbox "Breaths: use 1"
tappable button ="Roll Kindling call, Attack: 1d20+5"
tappable button "Mark of Quiet watch: Held"
shot phone
```

- **The page at 320 px,** with the navigation of the web app. The bar of the Studio has no room for it at this width.

```steps player on web
signin
size 320 2900
touch on
page /campaigns/<winter>/characters/<vesna>
unscrolled main
aligned rowheader ="Saving throw" button "Roll Kindling call, Saving throw, Effect: 1d6"
shot phone-320
touch off
size 1440 900
```

- **German and dark,** in every width. Time, range and duration come from the description.

```steps player
touch off
size 1440 1900
goto /settings/appearance
click radio "Dark"
click radio "Metric"
click combobox "Language"
click option "Deutsch"
see h1 "Einstellungen"
settle
goto /campaigns/<winter>/characters/<vesna>
see h3 "1. Strophe"
text region "Gesang" /\+3 \(STI\)/
text row /^Zunderruf/ /Vorsänger · Stufe 1[\s\S]*Aktion[\s\S]*27 m[\s\S]*Sofort/
text row /^Stille Wacht/ /8 Stunden[\s\S]*Gehalten/
see button ="Strophen ändern"
see button ="Zunderruf, Angriff würfeln: 1W20+5"
text radiogroup /filtern$/ /^Alle\s*Summtöne\s*1\. Strophe/
unscrolled main
axe main
shot german-dark
size 1024 1900
settle
unscrolled main
shot german-dark-medium
touch on
size 390 2900
settle
unscrolled main
axe main
shot german-dark-phone
size 320 2900
settle
unscrolled main
shot german-dark-320
touch off
size 1440 900
goto /settings/appearance
click radio "Hell"
click combobox "Sprache"
click option "English"
see h1 "Settings"
click radio "Imperial"
settle
```

- **A reader.** In the side panel of a running session the tables have no pencil and nothing to mark off, and the server hides the character from
  another person.

```steps gm
signin
mcp create_session {"campaignId":"<fires>","title":"A cold night"}
keep cold id
mcp create_encounter {"campaignId":"<fires>","title":"Frost at the door","sessionId":"<cold>"}
size 1440 900
goto /campaigns/<winter>/sessions
click first link /A cold night/
click link "Run session"
click button "Run initiative: Frost at the door"
click button "Start the fight"
click in list "Fighters of Vesna Emberlode" link /^Vesna Emberlode/
see in complementary "Tool: Details" region "1st verse"
see in complementary "Tool: Details" group "Breaths: 3 of 3 left · Night's rest"
see in complementary "Tool: Details" button ="Roll Kindling call, Attack: 1d20+5"
gone in complementary "Tool: Details" button /^Change/
gone in complementary "Tool: Details" checkbox
unscrolled complementary "Tool: Details"
shot reader
click in complementary "Tool: Details" button ="Close"
```

```steps admin
graphql { character(id: "<vesna>") { name } }
answer /"character":\s*null/
lacks "Vesna"
```

- **A retired character** still rolls, without a pencil and without anything to mark off.

```steps player
goto /campaigns/<winter>/characters/<vesna>
click button "Actions for Vesna Emberlode"
press "ArrowDown"
press "ArrowRight"
see menuitemradio "Retired"
settle
press "End"
press "Enter"
gone menuitem "Status"
gone button ="Change Verses"
gone in tabpanel "Verses" checkbox
see in region "1st verse" text "3 of 3 left · Night's rest"
see button ="Roll Kindling call, Attack: 1d20+5"
click tab "Features"
gone button /^Change/
gone text "Quiet watch"
shot retired
```

## Gotchas

- `Verses` is the name of the section, the field, the choice and the tab, so the journey names the role and the exact text.
- The candle song has uses of its own, which stand at its row, in `Stores` and at its action. The uses of a group stand only at its heading.
- The rows are stacked by the width of the sheet, not of the window: at 768 px the side bar makes the sheet narrower than 740 px.
- Not driven: the preview of the CLI, a book that is not open, a damage roll that is impossible, ten and more uses, and the printed sheet, which have
  tests.
