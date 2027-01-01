# Set rule options and give a character more

A game master switches the rule options of the rule system on and off for a campaign, and gives a finished character entries outside its
choices. The sheet says where they come from, and the server holds everybody to both.

## Sub-features

- `option-settings` shows every option with name, explanation and default in the campaign settings and stores a change.
- `option-effect` locks and unlocks choices when a character is created, levelled and changed, in the app and on the server.
- `option-offered` locks an entry of a content pack by its own data, in the app and on the server.
- `option-kept` lets a character keep what it chose before the option was switched off.
- `addition-add` gives a released entry with a note, and the values that follow from it are calculated.
- `addition-remove` takes it away at once. Undo brings it back with its note and origin.
- `addition-kept` keeps additions through a level up, a change of choices and a discarded workflow.
- `addition-owner` lets the owner of a character without a campaign do the same.
- `addition-player` lets the player of a campaign add entries of a kind with `ownerMayAdd`, and remove their own ones but none of the game
  master.
- `addition-terms` lets the rule system decide per character: a kind it does not offer is hidden, a locked entry shows its reason, and each
  way of an entry shows cost, time, the item it uses up and the roll before the confirm. The server takes the money and the item, and adds
  the entry only when the roll succeeds. A kind whose plugin call fails shows a warning with `Try again`, and an open dialog stays while
  the plugin is asked again.
- `held-entry` lets an item of the inventory hold an entry, such as the tune on a tune sheet, with undo. On a stack only one piece is split
  off to hold it. The server refuses one it may not hold.
- `Add entry` lists the entries under the groups of the rule system, where it declares some, and finds them by group name.

## How to get to it (user POV)

- Campaign, `Campaign settings`, section `Rule options`.
- The character page, below the sheet: section `Added entries`, button `Add entry`.
- Command bar: `Add entry` on a character page.

## Driving it with verify.ts

Preconditions: a fresh launch, or the journeys 1 to 30 passed. The journey installs the invented rule system `reed-ferry` and creates a world
and a campaign of its own.

- **Install the rule system** and prepare a campaign with a player.

```steps admin
http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/reed-ferry
answer /"status": "(imported|unchanged)"/
http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/mausritter
answer /"status": "(imported|unchanged)"/
```

```steps gm
mcp create_world {"kind":"Own","name":"Sedgemere"}
keep sedgemere id
mcp create_campaign {"worldId":"<sedgemere>","name":"The Acorn Road","ruleSystemId":"mausritter"}
mcp create_campaign {"worldId":"<sedgemere>","name":"The Reed Delta","ruleSystemId":"reed-ferry"}
keep created id
mcp invite_to_campaign {"campaignId":"<created>","email":"player@verify.example","locale":"en"}
graphql { myCampaigns { id name } }
keep delta myCampaigns "The Reed Delta" id
```

```steps player
signin
click button "Accept the invitation to The Reed Delta"
see h1 "The Reed Delta"
```

- **Settings.** Both options with their explanation and default. A change is stored.

```steps gm
signin
click in region "I lead" link /^The Reed Delta/
click link "Campaign settings"
see h1 "Settings of The Reed Delta"
text region "Rule options" "Players may choose the rare tongues of the delta."
text region "Rule options" "Every crew member also learns one piece of river lore."
unchecked switch "Allow rare tongues"
checked switch "Teach river lore"
description switch "Allow rare tongues" "Players may choose the rare tongues of the delta."
disabled button "Save rule options"
focus switch "Teach river lore"
press " "
click button "Save rule options"
disabled button "Save rule options"
reload
unchecked switch "Teach river lore"
unchecked switch "Allow rare tongues"
shot settings
graphql { myCampaigns { name ruleOptions { optionId isEnabled } } }
answer /"optionId": "river-lore",\s+"isEnabled": false/
lacks "rare-tongues"
refused "The rule plugin has no rule option 'fly'" graphql mutation { changeCampaignRuleOptions(input: { id: "<delta>", options: [{ optionId: "fly", isEnabled: true }] }) { errors { ... on Error { message } } } }
page /campaigns/<delta>/settings
```

- **A rule system without options** has no section.

```steps gm
goto /campaigns
click link /^The Acorn Road/
click link "Campaign settings"
see h1 "Settings of The Acorn Road"
see region "Basics"
gone region "Rule options"
```

- **The player** gets no settings page and may not change an option.

```steps player
goto /campaigns/<delta>/settings
see text "Back to the campaigns"
gone region "Rule options"
refused "Your role in this campaign does not allow" graphql mutation { changeCampaignRuleOptions(input: { id: "<delta>", options: [{ optionId: "rare-tongues", isEnabled: true }] }) { errors { ... on Error { message } } } }
```

- **Creation with the option off.** The rare tongue is locked with its reason, and river lore is not offered.

```steps player
goto /campaigns/<delta>/characters
click button "Create character"
see h2 ="Name"
fill textbox "What is your character called?" "Isa Reed"
click button "Next"
see h2 "Crew"
click radio "Pole crew"
click button "Next"
see h2 "Tongues"
click button /^Not available/
description checkbox ="Heron call" "Rare tongues need the permission of the game master."
force-click checkbox ="Heron call"
unchecked checkbox ="Heron call"
gone text "River lore"
shot locked
```

- **The server refuses** a draft with a rare tongue.

```steps player
graphql mutation { startCharacter(input: { campaignId: "<delta>", workflowId: "create" }) { character { id } errors { ... on Error { message } } } }
keep cheat startCharacter character id
graphql mutation($state: String!) { saveCharacterDraft(input: { id: "<cheat>", stepId: "review", state: $state, name: "Cal Sly" }) { errors { ... on Error { message } } } } variables {"state":"{\"systemId\":\"reed-ferry\",\"level\":1,\"values\":{},\"choices\":{\"reed-ferry:crew:pole#tongues\":{\"entries\":[\"reed-ferry:tongue:eel-murmur\"]}},\"entries\":[{\"id\":\"reed-ferry:crew:pole\"}]}"}
refused "Rare tongues need the permission of the game master." graphql mutation { completeCharacterWorkflow(input: { id: "<cheat>" }) { errors { ... on Error { message } } } }
```

- **Switch it on.**

```steps gm
goto /campaigns/<delta>/settings
click switch "Allow rare tongues"
click button "Save rule options"
disabled button "Save rule options"
reload
checked switch "Allow rare tongues"
```

- **Pick it and finish.**

```steps player
goto /campaigns/<delta>/characters
click link /^Continue Isa Reed/
see h2 "Tongues"
click checkbox /^Marsh cant/
click checkbox /^Heron call/
checked checkbox /^Heron call/
click button "Next"
see h2 "Review"
click button "Finish"
see h1 "Isa Reed"
text region "Tongues" "Heron call"
graphql { myCharacters { id name } }
keep isa myCharacters "Isa Reed" id
```

- **Off again.** The sheet is as before, and a change of choices keeps the rare tongue while a new one is locked.

```steps gm
goto /campaigns/<delta>/settings
click switch "Allow rare tongues"
click button "Save rule options"
disabled button "Save rule options"
reload
unchecked switch "Allow rare tongues"
```

```steps player
reload
see h1 "Isa Reed"
text region "Tongues" "Heron call"
click button "Change choices"
see h1 "Change choices"
see h2 "Crew"
click button "Next"
see h2 "Tongues"
checked checkbox /^Heron call/
click button /^Not available/
description checkbox ="Eel murmur" "Rare tongues need the permission of the game master."
click button "Next"
see h2 "Review"
click button "Finish"
see h1 "Isa Reed"
text region "Tongues" "Heron call"
```

- **Another character** still may not have one.

```steps player
refused "Rare tongues need the permission of the game master." graphql mutation { completeCharacterWorkflow(input: { id: "<cheat>" }) { errors { ... on Error { message } } } }
```

- **The player adds what is open to the owner,** a keepsake and no tongue, and removes it again.

```steps player
see region "Added entries"
click button "Add entry"
see dialog "Add entry"
gone in dialog "Add entry" combobox "Kind"
gone in dialog "Add entry" radio "Drowned court"
click in dialog "Add entry" radio "Otter charm"
click in dialog "Add entry" button ="Add"
gone dialog "Add entry"
text region "Added entries" "Added by the owner"
text region "Abilities" /Reach\s*3/
shot player-added
refused "Only the game master of the campaign adds this to a character." graphql mutation { addCharacterAddition(input: { id: "<isa>", kindId: "tongue", entryId: "reed-ferry:tongue:drowned-court" }) { errors { ... on Error { message } } } }
click button "Remove Otter charm"
gone button "Remove Otter charm"
click button "Undo"
see button "Remove Otter charm"
click button "Remove Otter charm"
gone button "Remove Otter charm"
text region "Abilities" /Reach\s*1/
```

- **Add.** The dialog offers only released entries the character lacks, and gives the focus back to its button.

```steps gm
goto /campaigns/<delta>/characters/<isa>
see h1 "Isa Reed"
text region "Abilities" /Reach\s*1/
focus button "Add entry"
press "Enter"
see dialog "Add entry"
press "Escape"
gone dialog "Add entry"
focused button "Add entry"
press "Enter"
see dialog "Add entry"
see in dialog "Add entry" radio "Drowned court"
see in dialog "Add entry" radio "Bargee talk"
gone in dialog "Add entry" radio "Heron call"
gone in dialog "Add entry" radio "Marsh cant"
gone in dialog "Add entry" radio "First speech"
disabled in dialog "Add entry" button ="Add"
shot dialog
click in dialog "Add entry" radio "Drowned court"
fill in dialog "Add entry" textbox "Note" "Learned from the ferrywoman at the drowned court, over a long winter of night crossings."
click in dialog "Add entry" button ="Add"
gone dialog "Add entry"
focused button "Add entry"
click button "Add entry"
click in dialog "Add entry" combobox "Kind"
click option "Keepsake"
click in dialog "Add entry" radio "Otter charm"
fill in dialog "Add entry" textbox "Note" "A gift of the net crew."
click in dialog "Add entry" button ="Add"
gone dialog "Add entry"
text region "Abilities" /Reach\s*3/
text region "Tongues" /Drowned court[\s\S]*From the game master[\s\S]*over a long winter/
text region "Keepsakes" /Otter charm[\s\S]*From the game master[\s\S]*A gift of the net crew\./
reload
text region "Abilities" /Reach\s*3/
see button "Remove Otter charm"
shot added
graphql { character(id: "<isa>") { additions { entryId note isFromGameMaster } calculation { stats } } }
answer "reed-ferry:keepsake:otter-charm"
answer /\\"reach\\":3/
page /campaigns/<delta>/characters/<isa>
```

- **The server refuses** what the dialog does not offer.

```steps gm
refused "cannot be added as 'tongue'" graphql mutation { addCharacterAddition(input: { id: "<isa>", kindId: "tongue", entryId: "reed-ferry:tongue:first-speech" }) { errors { ... on Error { message } } } }
refused "This character already has this addition." graphql mutation { addCharacterAddition(input: { id: "<isa>", kindId: "tongue", entryId: "reed-ferry:tongue:drowned-court" }) { errors { ... on Error { message } } } }
refused "note of an addition" graphql mutation { addCharacterAddition(input: { id: "<isa>", kindId: "tongue", entryId: "reed-ferry:tongue:eel-murmur", note: "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx" }) { errors { ... on Error { message } } } }
```

- **The player sees it** and cannot remove it.

```steps player
reload
text region "Abilities" /Reach\s*3/
text region "Keepsakes" "From the game master"
text region "Added entries" "A gift of the net crew."
see button "Add entry"
gone button /^Remove /
refused "Only the game master of the campaign changes an addition of the game master." graphql mutation { removeCharacterAddition(input: { id: "<isa>", entryId: "reed-ferry:keepsake:otter-charm" }) { errors { ... on Error { message } } } }
```

- **Remove,** and take that back.

```steps gm
click button "Remove Otter charm"
gone button "Remove Otter charm"
text region "Abilities" /Reach\s*1/
gone text "A gift of the net crew."
click button "Undo"
see button "Remove Otter charm"
text region "Abilities" /Reach\s*3/
text region "Keepsakes" "A gift of the net crew."
reload
see button "Remove Otter charm"
```

- **Level up.** The addition is already there, and it stays.

```steps player
reload
click button "Level up"
see h1 "Level up"
see h2 "Learn"
description radio "Drowned court" /You already have this from the game master/
force-click radio "Drowned court"
unchecked radio "Drowned court"
click button /^Not available/
description radio ="Eel murmur" "Rare tongues need the permission of the game master."
click radio /^Reed signs/
shot already-yours
click button "Next"
see h2 "Review"
click button "Finish"
see h1 "Isa Reed"
text region "Tongues" "Reed signs"
text region "Tongues" "Drowned court"
text region "Abilities" /Reach\s*3/
```

- **A discarded change** leaves them.

```steps player
click button "Change choices"
see h1 "Change choices"
see h2 "Crew"
goto /campaigns/<delta>/characters/<isa>
click button "Discard"
gone button "Discard"
reload
text region "Added entries" "Drowned court"
text region "Added entries" "Otter charm"
```

- **Without a campaign** the defaults count, and the owner adds.

```steps player
graphql mutation { startOwnCharacter(input: { ruleSystemId: "reed-ferry" }) { character { id } errors { ... on Error { message } } } }
keep loner startOwnCharacter character id
graphql mutation($state: String!) { saveCharacterDraft(input: { id: "<loner>", stepId: "review", state: $state, name: "Ebb Alone" }) { errors { ... on Error { message } } } } variables {"state":"{\"systemId\":\"reed-ferry\",\"level\":1,\"values\":{},\"choices\":{\"reed-ferry:crew:pole#tongues\":{\"entries\":[\"reed-ferry:tongue:eel-murmur\"]},\"reed-ferry:crew:pole#river-lore\":{\"options\":[\"fords\"]}},\"entries\":[{\"id\":\"reed-ferry:crew:pole\"}]}"}
refused "Rare tongues need the permission of the game master." graphql mutation { completeCharacterWorkflow(input: { id: "<loner>" }) { errors { ... on Error { message } } } }
graphql mutation($state: String!) { saveCharacterDraft(input: { id: "<loner>", stepId: "review", state: $state, name: "Ebb Alone" }) { errors { ... on Error { message } } } } variables {"state":"{\"systemId\":\"reed-ferry\",\"level\":1,\"values\":{},\"choices\":{\"reed-ferry:crew:pole#tongues\":{\"entries\":[\"reed-ferry:tongue:marsh-cant\"]},\"reed-ferry:crew:pole#river-lore\":{\"options\":[\"fords\"]}},\"entries\":[{\"id\":\"reed-ferry:crew:pole\"}]}"}
graphql mutation { completeCharacterWorkflow(input: { id: "<loner>" }) { errors { ... on Error { message } } } }
goto /characters/<loner>
see h1 "Ebb Alone"
click button "Add entry"
click in dialog "Add entry" radio "Reed signs"
click in dialog "Add entry" button ="Add"
gone dialog "Add entry"
text region "Tongues" "Added by the owner"
text region "Added entries" "Added by the owner"
```

```steps gm
refused "The character was not found." graphql mutation { addCharacterAddition(input: { id: "<loner>", kindId: "tongue", entryId: "reed-ferry:tongue:bargee-talk" }) { errors { ... on Error { message } } } }
```

- **Undo keeps the origin.** The owner brings that character into the campaign. The game master removes the entry and takes that back: it still
  comes from the owner, and nobody restores it twice.

```steps player
goto /campaigns/<delta>/characters
click button "Assign my character"
click in dialog "Assign my character" combobox "Character"
click option "Ebb Alone"
click in dialog "Assign my character" button "Assign character"
see link ="Ebb Alone"
```

```steps gm
goto /campaigns/<delta>/characters/<loner>
see h1 "Ebb Alone"
text region "Added entries" "Added by the owner"
click button "Remove Reed signs"
gone button "Remove Reed signs"
click button "Undo"
see button "Remove Reed signs"
text region "Added entries" "Added by the owner"
reload
text region "Added entries" "Added by the owner"
graphql { character(id: "<loner>") { additions { entryId role isFromGameMaster } } }
answer /"role": "speaker"/
answer /"isFromGameMaster": false/
refused "This addition can no longer be restored." graphql mutation { restoreCharacterAddition(input: { id: "<loner>", entryId: "reed-ferry:tongue:reed-signs" }) { errors { ... on Error { message } } } }
```

- **An entry of a content pack** that asks for more reach than the character has is locked, one without a demand is free. The plugin names
  neither of them.

```steps admin
signin
http POST /admin/packages @tooling/verify/fixtures/content-packs/reed-ferry-almanac
answer /"status": "(imported|unchanged)"/
graphql { bookOwners(search: "Greta") { edges { node { id displayName } } } }
keep greta bookOwners edges 0 node id
graphql mutation { assignBook(input: { userId: "<greta>", bookId: "reed-ferry:ferry-almanac" }) { bookOwner { id } errors { ... on Error { message } } } }
```

```steps gm
graphql mutation { unlockCampaignBook(input: { campaignId: "<delta>", bookId: "reed-ferry:ferry-almanac" }) { campaign { id } errors { ... on Error { message } } } }
```

```steps player
goto /campaigns/<delta>/characters
click button "Create character"
see h2 ="Name"
fill textbox "What is your character called?" "Tilda Bank"
click button "Next"
see h2 "Crew"
click radio "Pole crew"
click button "Next"
see h2 "Tongues"
see checkbox /^Lamp code/
click button /^Not available/
description checkbox ="Tide drumming" "This tongue needs a reach of 3."
shot offered-locked
graphql mutation($state: String!) { saveCharacterDraft(input: { id: "<cheat>", stepId: "review", state: $state, name: "Cal Sly" }) { errors { ... on Error { message } } } } variables {"state":"{\"systemId\":\"reed-ferry\",\"level\":1,\"values\":{},\"choices\":{\"reed-ferry:crew:pole#tongues\":{\"entries\":[\"reed-ferry:tongue:tide-drumming\"]}},\"entries\":[{\"id\":\"reed-ferry:crew:pole\"}]}"}
refused "This tongue needs a reach of 3." graphql mutation { completeCharacterWorkflow(input: { id: "<cheat>" }) { errors { ... on Error { message } } } }
click checkbox /^Lamp code/
checked checkbox /^Lamp code/
```

- **A net crew member** with 20 shells and a tune sheet. The player writes a tune on the sheet, takes it off with undo and writes it again.
  The server refuses a keepsake on it. Isa of the pole crew never saw the kind `Tune` above: the dialog had no `Kind` field.

```steps player
graphql mutation { startCharacter(input: { campaignId: "<delta>", workflowId: "create" }) { character { id } errors { ... on Error { message } } } }
keep nell startCharacter character id
graphql mutation($state: String!) { saveCharacterDraft(input: { id: "<nell>", stepId: "review", state: $state, name: "Nell Net" }) { errors { ... on Error { message } } } } variables {"state":"{\"systemId\":\"reed-ferry\",\"level\":1,\"values\":{},\"choices\":{\"reed-ferry:crew:net#tongues\":{\"entries\":[\"reed-ferry:tongue:marsh-cant\"]},\"reed-ferry:crew:net#river-lore\":{\"options\":[\"fords\"]}},\"entries\":[{\"id\":\"reed-ferry:crew:net\"}]}"}
graphql mutation { completeCharacterWorkflow(input: { id: "<nell>" }) { errors { ... on Error { message } } } }
graphql mutation($patch: String!) { changeCharacterPlay(input: { id: "<nell>", patch: $patch }) { errors { ... on Error { message } } } } variables {"patch":"{\"values\":{\"shells\":20},\"inventory\":{\"sheet\":{\"entry\":\"reed-ferry:gear:tune-sheet\",\"quantity\":1}}}"}
refused "cannot hold" graphql mutation($patch: String!) { changeCharacterPlay(input: { id: "<nell>", patch: $patch }) { errors { ... on Error { message } } } } variables {"patch":"{\"inventory\":{\"sheet\":{\"holds\":\"reed-ferry:keepsake:otter-charm\"}}}"}
goto /campaigns/<delta>/characters/<nell>
see h1 "Nell Net"
text in region "Hold" button ="Tune of Tune sheet" "Holds nothing"
click in region "Hold" button ="Tune of Tune sheet"
click option "Ebb hum"
text in region "Hold" button ="Tune of Tune sheet" "Ebb hum"
click in region "Hold" button "Clear Tune of Tune sheet"
text in region "Hold" button ="Tune of Tune sheet" "Holds nothing"
see text ="Tune sheet no longer holds Ebb hum"
click last button "Undo"
text in region "Hold" button ="Tune of Tune sheet" "Ebb hum"
reload
text in region "Hold" button ="Tune of Tune sheet" "Ebb hum"
shot held-entry
```

- **Terms of a tune.** Higher tunes are locked with their reason. The sheet needs a roll of at least 10 and is lost when it fails, the purse
  keeps its shells. The elder is too dear for 10 shells, so the dialog says what is missing and cannot confirm.

```steps player
click button "Add entry"
click in dialog "Add entry" combobox "Kind"
click option "Tune"
disabled in dialog "Add entry" radio /^Mist reel/
text dialog "Add entry" "Needs level 2."
click in dialog "Add entry" radio "Ebb hum"
checked in dialog "Add entry" radio "From a tune sheet"
text in dialog "Add entry" group "Terms" /Cost\s*4 sh/
text in dialog "Add entry" group "Terms" "Tune sheet with Ebb hum"
text in dialog "Add entry" group "Terms" "Reach check, at least 10"
text in dialog "Add entry" group "Terms" "Not added, Tune sheet is lost"
disabled in dialog "Add entry" button ="Add"
shot terms
axe dialog "Add entry"
fill in dialog "Add entry" spinbutton /Roll total/ "3"
click in dialog "Add entry" button ="Add"
gone dialog "Add entry"
see text "The roll failed"
see text "Ebb hum was not added. Lost: Tune sheet."
shot roll-failed
gone in region "Hold" button ="Tune of Tune sheet"
graphql { character(id: "<nell>") { play additions { entryId } } }
answer /\\"shells\\":20/
lacks "tune-sheet"
lacks "reed-ferry:tune:ebb-hum"
graphql mutation($patch: String!) { changeCharacterPlay(input: { id: "<nell>", patch: $patch }) { errors { ... on Error { message } } } } variables {"patch":"{\"values\":{\"shells\":10}}"}
reload
click button "Add entry"
click in dialog "Add entry" combobox "Kind"
click option "Tune"
click in dialog "Add entry" radio "Ebb hum"
text in dialog "Add entry" group "Terms" "From a river elder"
text in dialog "Add entry" group "Terms" "5 sh are missing"
disabled in dialog "Add entry" button ="Add"
press "Escape"
```

- **The server** holds everybody to the terms: no way, a locked tune, a way without its roll, too little money, and the pole crew.

```steps player
refused "Choose how the character gets" graphql mutation { addCharacterAddition(input: { id: "<nell>", kindId: "tune", entryId: "reed-ferry:tune:ebb-hum" }) { errors { ... on Error { message } } } }
refused "is locked for this character: Needs level 2." graphql mutation { addCharacterAddition(input: { id: "<nell>", kindId: "tune", entryId: "reed-ferry:tune:mist-reel", way: "elder" }) { errors { ... on Error { message } } } }
refused "cannot pay the way 'elder'" graphql mutation { addCharacterAddition(input: { id: "<nell>", kindId: "tune", entryId: "reed-ferry:tune:ebb-hum", way: "elder" }) { errors { ... on Error { message } } } }
refused "does not offer this kind of entry" graphql mutation { addCharacterAddition(input: { id: "<isa>", kindId: "tune", entryId: "reed-ferry:tune:ebb-hum", way: "elder" }) { errors { ... on Error { message } } } }
```

- **From the elder** with enough shells: the tune is added and 15 shells are paid.

```steps player
graphql mutation($patch: String!) { changeCharacterPlay(input: { id: "<nell>", patch: $patch }) { errors { ... on Error { message } } } } variables {"patch":"{\"values\":{\"shells\":20}}"}
reload
click button "Add entry"
click in dialog "Add entry" combobox "Kind"
click option "Tune"
click in dialog "Add entry" radio "Ebb hum"
text in dialog "Add entry" group "Terms" /Time\s*3 days/
click in dialog "Add entry" button ="Add"
gone dialog "Add entry"
text region "Tunes" "Ebb hum"
text region "Added entries" "Ebb hum"
graphql { character(id: "<nell>") { play } }
answer /\\"shells\\":5/
```

- **In German,** also at the width of a phone.

```steps gm
goto /settings/appearance
click combobox "Language"
click option "Deutsch"
see h1 "Einstellungen"
settle
goto /campaigns/<delta>/settings
see region "Regel-Optionen"
text region "Regel-Optionen" "Seltene Sprachen erlauben"
size 390 844
scroll region "Regel-Optionen"
shot settings-german-phone
size 1440 900
goto /campaigns/<delta>/characters/<isa>
text region "Sprachen" "Von der Spielleitung"
size 390 844
scroll region "Sprachen"
shot sheet-german-phone
scroll button "Eintrag hinzufügen"
click button "Eintrag hinzufügen"
see in dialog "Eintrag hinzufügen" radio "Kahndeutsch"
shot dialog-german-phone
size 390 460
see in dialog "Eintrag hinzufügen" button "Abbrechen"
shot dialog-german-short
press "Escape"
size 1440 900
goto /settings/appearance
click combobox "Sprache"
click option "English"
see h1 "Settings"
settle
```

## Gotchas

- A checkbox is named by its label alone, an open radio of a list by label and text.
- `Undo` is there for 10 seconds. The server restores a removed entry for 5 minutes, and only in the campaign it was removed in.
- The tune kind asks the rule system with the known inventory: a character without a stored inventory is asked with the calculated one.
- Not driven: the command `Add entry`, an entry of a closed book, a transfer into another campaign and a migration
  to a new plugin version. Tests of the server cover the last three.
