# Play a character and level up

A player plays from the sheet: hit points, resources, conditions and items are kept, and the character gains a level.

## Sub-features

- `play-hit-points` takes damage and heals.
- `play-rolls` rolls a saving throw and a skill from the sheet, with disadvantage in armor without training.
- `play-resources` uses up a feature such as `Second Wind`.
- `play-conditions` switches a condition on in the overview of the sheet.
- `play-inventory` equips and adds items. Armor changes the armor class.
- `play-armor` puts armor and a shield on and off: armor class, attacks, disadvantage, spells and inactive features follow, in print and over MCP too.
- `play-rest` restores everything and can be undone.
- `level-up` walks through hit points and new features.
- `character-status` retires a character, with undo.
- `play-private` keeps the sheet from other people.
- `play-attributes` shows the attributes as a tab of their own in a sheet of one column, and beside the tabs in two.
- `play-entry-names` opens the details of an entry from its name, with a finger on a phone.

## How to get to it (user POV)

- `My characters`, then the name. In a campaign: `Characters`, then the name.
- Command bar: `Open character`, and on the sheet `Level up`, `Short rest` and `Long rest`.
- The side panel `Details` shows the same sheet, without `Level up`: from a linked name in a text, or in a running session.
- The tracker of a running fight changes the same hit points and conditions.
- Status: `Actions for <name>`, then `Status`.
- An agent over MCP: `list_character_workflows` to level up, `get_character_play` for the sheet values. The journey is `work-with-an-agent`.

## Driving it with verify.ts

Preconditions: `create-character` has passed on this launch. `Bruna Wick` is level 1 and unhurt.

- **Play.** Damage, a used resource, a condition, armor off and on, and a new item survive a reload.

```steps player
signin
click in navigation "Areas" link "My characters"
click link ="Bruna Wick"
see h1 "Bruna Wick"
click in group ="Strength" button /^Roll Strength saving throw: 1d20\+\d+$/
see first text /Strength saving throw 1d20\+\d+: \d+ · \d+/
click in group ="Strength" button /^Roll Athletics: 1d20\+\d+$/
see first text /Athletics 1d20\+\d+: \d+ · \d+/
click button /^Roll Strength check: 1d20\+\d+$/
see first text /Strength check 1d20\+\d+: \d+ · \d+/
see button /^Roll Initiative: 1d20\+\d+$/
shot value-rolls
fill spinbutton "Amount" "4"
click button ="Damage"
text region "Hit Points" "Hit Points: 9 of 13"
click checkbox "Second Wind: use 1"
see group /^Second Wind: 1 of 2 left/
click button "Add a condition"
see dialog "Conditions"
click in dialog "Conditions" button ="Poisoned"
pressed in dialog "Conditions" button ="Poisoned"
press "Escape"
gone dialog "Conditions"
text region "Conditions" "Poisoned"
see button "Details of Poisoned"
click tab "Inventory"
click switch "Equip Chain Mail"
text region "Overview" /Armor Class\s*11/
click switch "Equip Chain Mail"
text region "Overview" /Armor Class\s*17/
see in table "Equipment" columnheader "Active"
see in table "Equipment" columnheader "Quantity"
see in table "Equipment" columnheader "Weight"
see in table "Equipment" columnheader "Price"
see in table "Equipment" columnheader "Notes"
fill textbox "Name of your own item" "Wax Seal"
click button "Add your own item"
see button "Remove Wax Seal"
settle
reload
see h1 "Bruna Wick"
text region "Hit Points" "Hit Points: 9 of 13"
text region "Conditions" "Poisoned"
see button "Remove Wax Seal"
shot played
```

- **Attributes on a phone.** In one column the sheet opens with `Actions`, and `Attributes` is the first tab, with its own address. It survives a reload. A wide sheet has no such tab and opens `Actions` there.

```steps player
signin
size 1440 900
click in navigation "Areas" link "My characters"
click link ="Bruna Wick"
see h1 "Bruna Wick"
see group ="Strength"
gone tab ="Attributes"
size 390 844
see tab ="Attributes"
see tabpanel ="Actions"
gone group ="Strength"
see table ="Action"
shot attributes-phone-closed
click tab ="Attributes"
url "tab=_start"
see in tabpanel ="Attributes" group ="Strength"
see in tabpanel ="Attributes" region "Proficiencies"
above region "Abilities and Skills" region "Proficiencies"
settle
reload
see tabpanel ="Attributes"
see group ="Strength"
shot attributes-phone
size 1440 900
gone tab ="Attributes"
see tabpanel ="Actions"
see group ="Strength"
shot attributes-wide
size 390 844
see tabpanel ="Attributes"
size 320 700
scroll tab ="Attributes"
uncut tab ="Attributes"
uncut tab ="Actions"
shot attributes-320
click tab ="Actions"
see tabpanel ="Actions"
gone group ="Strength"
size 1440 900
graphql { myCharacters { id name } }
keep bruna myCharacters "Bruna Wick" id
page /characters/<bruna>?tab=_start
```

- **Gain a level.** 13 hit points become 22: 6 on average, 2 for constitution and 1 for the dwarf. The damage stays. The API has the same.

```steps player
click button "Level up"
see h1 "Level up"
see h2 "Class"
click button ="Next"
see h2 ="Hit Points"
click radio /^Average/
click button ="Next"
see h2 ="Features"
see h3 ="What you gain"
text group "Features and choices" "Action Surge"
click button ="Next"
see h2 "Review"
click button "Finish"
see h1 "Bruna Wick"
see text ="Level 2"
text region "Hit Points" "Hit Points: 18 of 22"
click button "Long rest"
text region "Hit Points" "Hit Points: 22 of 22"
click button "Undo"
text region "Hit Points" "Hit Points: 18 of 22"
gone button "Undo"
click button "Actions for Bruna Wick"
press "ArrowDown"
press "ArrowRight"
see menuitemradio "Retired"
settle
press "End"
press "Enter"
gone menuitem "Status"
gone button "Level up"
click button "Undo"
see button "Level up"
settle
reload
see text ="Level 2"
text region "Hit Points" "Hit Points: 18 of 22"
shot level-2
graphql { myCharacters { id name status play } }
answer "Wax Seal"
answer "\"status\": \"ACTIVE\""
answer /hitPoints\\":\s*4/
keep bruna myCharacters "Bruna Wick" id
mcp list_my_characters
answer /"level":\s*2/
keep brunaPlain "Bruna Wick" id
```

- **Names with a finger.** On a phone the name of a weapon is 44 px high, also in the first row of the attacks and in a list that wraps, and a tap opens its details, which say what the card says elsewhere.

```steps player
touch on
size 390 844
reload
see h1 "Bruna Wick"
click tab "Actions"
scroll table ="Action"
tappable first button ="Greatsword"
click first button ="Greatsword"
see in dialog "Details" h2 "Greatsword"
see in dialog "Details" text /^Martial Melee weapon\. It deals 2d6 Slashing damage/
shot phone-name-details
click in dialog "Details" button ="Close"
gone dialog "Details"
click tab "Attributes"
tappable button ="Simple Weapons"
tappable button ="Medium Armor"
size 1440 900
touch off
```

- **Not visible to others.** The admin is no owner and shares no campaign with the character.

```steps admin
signin
goto /characters/<bruna>
see h1 "Not found"
refused /[Nn]ot found/ mcp get_character {"characterId":"<brunaPlain>"}
```

- **Armor and shield on and off.** A level 1 monk (Strength +1, Dexterity +3, Wisdom +3, spear) has no training with armor. Without leather armor and shield: armor class 16, spear +5 and 1d6+3. With both: armor class 14, spear +3 and 1d6+1, disadvantage with its reason, no spells, two features off. Sheet, print view and MCP agree. It needs no other journey and uses a character of the game master without a campaign, built over GraphQL.

```steps gm
signin
graphql mutation { startOwnCharacter(input: { ruleSystemId: "dnd-2024" }) { character { id } errors { ... on Error { message } } } }
keep monk startOwnCharacter character id
graphql mutation($state: String!) { saveCharacterDraft(input: { id: "<monk>", stepId: "details", state: $state, name: "Sora Reed" }) { errors { ... on Error { message } } } } variables {"state":"{\"systemId\":\"dnd-2024\",\"level\":1,\"values\":{\"str\":10,\"dex\":10,\"con\":10,\"int\":10,\"wis\":10,\"cha\":10},\"choices\":{\"dnd-2024:class:monk#skills\":{\"entries\":[\"dnd-2024:skill:acrobatics\",\"dnd-2024:skill:athletics\"]},\"dnd-2024:class:monk#tool\":{\"entries\":[\"dnd-2024:tool:alchemists-supplies\"]},\"create#languages\":{\"entries\":[\"dnd-2024:language:common-sign-language\",\"dnd-2024:language:draconic\"]},\"dnd-2024:feat:magic-initiate-cleric#cantrips\":{\"entries\":[\"dnd-2024:spell:guidance\",\"dnd-2024:spell:light\"]},\"dnd-2024:feat:magic-initiate-cleric#spellcasting-ability\":{\"options\":[\"int\"]},\"create#ability-method\":{\"options\":[\"roll\"]},\"create#rolled-scores\":{\"rolls\":[12,16,12,10,16,10],\"assign\":{\"str\":12,\"dex\":16,\"con\":12,\"int\":10,\"wis\":16,\"cha\":10}},\"dnd-2024:background:acolyte#ability-scores\":{\"assign\":{\"cha\":2,\"int\":1}},\"dnd-2024:feat:magic-initiate-cleric#level-1-spell\":{\"entries\":[\"dnd-2024:spell:guiding-bolt\"]},\"dnd-2024:class:monk#equipment\":{\"options\":[\"a\"]},\"dnd-2024:background:acolyte#equipment\":{\"options\":[\"b\"]},\"create#alignment\":{\"options\":[\"neutral\"]}},\"entries\":[{\"id\":\"dnd-2024:class:monk\"},{\"id\":\"dnd-2024:background:acolyte\"},{\"id\":\"dnd-2024:species:dwarf\"}]}"}
graphql mutation { completeCharacterWorkflow(input: { id: "<monk>" }) { errors { ... on Error { message } } } }
mcp list_campaigns
keep lamps "The Dimming Lamps" id
mcp list_my_characters
keep sora "Sora Reed" id
goto /characters/<monk>
see h1 "Sora Reed"
click tab "Inventory"
click button "Add an item"
type "Leather Armor"
click option /^Leather Armor 10 lb\./
see button "Remove Leather Armor"
click button "Add an item"
type "Shield"
click option /^Shield 6 lb\./
see button "Remove Shield"
click switch "Equip Leather Armor"
click switch ="Equip Shield"
text region "Overview" /Armor Class\s*14/
text region ="Armor" "No training with Leather Armor: Disadvantage on D20 Tests with Strength or Dexterity, and no spells can be cast."
text region ="Armor" "No training with Shield: no Armor Class bonus."
shot armor-on-inventory
click tab "Actions"
click in group ="Dexterity" button /^Roll Dexterity saving throw: 2d20kl1\+\d+$/
see first text /Dexterity saving throw 2d20kl1\+\d+: \d+ · \d+ \(\d+\), \d+, does not count/
click in group ="Dexterity" button /^Roll Acrobatics: 2d20kl1\+\d+$/
see first text /Acrobatics 2d20kl1\+\d+: \d+ · \d+ \(\d+\), \d+, does not count/
shot armor-on-skill-roll
see in row /^Spear/ button "Roll Spear, Attack: 2d20kl1+3"
see in row /^Spear/ button "Roll Spear, Damage: 1d6+1 piercing"
text row /^Guiding Bolt/ /—/
see first button "Disadvantage: No training with Leather Armor"
see in table ="Action" button "Not possible: No training with Leather Armor"
click in group "Dexterity" first button "Disadvantage: No training with Leather Armor"
see dialog "Disadvantage"
shot armor-on-reason
press "Escape"
gone dialog "Disadvantage"
shot armor-on-actions
click tab "Spells"
see in region "Spellcasting" button "Not possible: No training with Leather Armor"
shot armor-on-spells
click tab "Features"
text region ="Features & Traits" "Martial Arts (only without armor and shield and without weapons other than Simple Melee weapons or Martial Melee weapons (Light))"
text region ="Features & Traits" "Unarmored Defense (only without armor and shield)"
shot armor-on-features
settle
reload
see h1 "Sora Reed"
text region "Overview" /Armor Class\s*14/
size 900 900
click tab "Attributes"
max-height in region "Abilities and Skills" listitem 28
size 390 844
scroll region "Overview"
shot armor-on-phone-overview
click tab "Attributes"
touch on
scroll group "Dexterity"
shot armor-on-phone-abilities
unbroken in group ="Strength" text ="Athletics"
unbroken in group ="Dexterity" text ="Acrobatics"
unbroken in group ="Intelligence" text ="Investigation"
unbroken in group ="Wisdom" text ="Perception"
touch off
click tab "Actions"
scroll table ="Action"
shot armor-on-phone-attacks
click tab "Inventory"
scroll table "Equipment"
shot armor-on-phone-inventory
click tab "Features"
scroll region ="Features & Traits"
shot armor-on-phone-features
size 1440 900
click button "Actions for Sora Reed"
click menuitem "Print character sheet"
see h1 "Print view"
text region "Page 1" /Armor\s*Class\s*14/
text region "Page 1" "No training with Leather Armor: Disadvantage"
text region "Page 1" "No training with Shield: no Armor Class bonus."
text region "Page 1" "Unarmored Defense (only without armor and shield)"
text region "Page 1" /Spear\s*\+3\s*D\s*1d6\+1/
see first text "No training with Leather Armor"
gone region "Continuation"
shot armor-on-print
size 390 844
shot armor-on-phone-print
size 1440 900
mcp get_character {"characterId":"<sora>"}
answer /armorClass\\":14/
answer /2d20kl1\+3/
mcp describe_character_rolls {"campaignId":"<lamps>","character":{"systemId":"dnd-2024","level":1,"values":{"str":12,"dex":16,"con":12,"int":11,"wis":16,"cha":12},"choices":{},"entries":[{"id":"dnd-2024:class:monk"},{"id":"dnd-2024:weapon:spear","as":"equipped"},{"id":"dnd-2024:armor:leather","as":"equipped"},{"id":"dnd-2024:armor:shield","as":"equipped"}]}}
answer /"2d20kl1\+3"/
answer /1d6\+1 piercing/
answer "No training with Leather Armor"
click link "Back"
see h1 "Sora Reed"
click tab "Inventory"
click switch "Equip Leather Armor"
click switch ="Equip Shield"
text region "Overview" /Armor Class\s*16/
gone text "Armor Training"
click tab "Actions"
see in row /^Spear/ button "Roll Spear, Attack: 1d20+5"
see in row /^Spear/ button "Roll Spear, Damage: 1d6+3 piercing"
see in row /^Guiding Bolt/ button /^Roll Guiding Bolt, Attack: 1d20\+2$/
gone button "Disadvantage: No training with Leather Armor"
click in group ="Dexterity" button /^Roll Acrobatics: 1d20\+\d+$/
see first text /Acrobatics 1d20\+\d+: \d+ · \d+/
shot armor-off-actions
click tab "Features"
gone text "Inactive Features"
click button "Actions for Sora Reed"
click menuitem "Print character sheet"
see h1 "Print view"
text region "Page 1" /Armor\s*Class\s*16/
text region "Page 1" /Spear\s*\+5\s*1d6\+3/
gone text "No training with Leather Armor"
gone text "Inactive Features"
shot armor-off-print
mcp get_character {"characterId":"<sora>"}
answer /armorClass\\":16/
lacks "No training with"
mcp describe_character_rolls {"campaignId":"<lamps>","character":{"systemId":"dnd-2024","level":1,"values":{"str":12,"dex":16,"con":12,"int":11,"wis":16,"cha":12},"choices":{},"entries":[{"id":"dnd-2024:class:monk"},{"id":"dnd-2024:weapon:spear","as":"equipped"}]}}
answer /"1d20\+5"/
answer /1d6\+3 piercing/
lacks "No training with"
```

## Gotchas

- GraphQL has no field for the level of a character, it is in the JSON of `state`. MCP has `level`. `state` and `play` are JSON inside a
  string, so their quotes are escaped in the answer.
- The menu `Status` closes when the pointer jumps to it. The journey chooses with the keyboard. While a menu is open, the page behind it has no roles, so `gone` proves nothing.
- `Damage` with an empty `Amount` only moves the focus.
- The sheet changes before it is saved: `settle` before `reload`.
- `Short rest` and rolling hit points in the level up use dice. The journey takes the average.
