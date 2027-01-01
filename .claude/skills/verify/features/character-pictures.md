# Give a character a name, an avatar and a cover

Whoever may edit a character gives it an avatar, shown round, and a cover, a strip at the top of its sheet, and changes its name. Everybody who may
see the character sees them.
In the Studio their own agent can also make them.

## Sub-features

- `picture-upload` stores both pictures on `Save`, `Cancel` stores nothing.
- `name-change` renames from the pen at the avatar, refuses an empty name, and an open level-up does not bring the old name back.
- `picture-crop` cuts a square section of the avatar, chosen with sliders or by dragging.
- `picture-shown` shows the avatar in lists, on the page, in the member list, in a fight and in the side panel, and the initials without one.
- `picture-replace` lets the game master change the picture of a player.
- `picture-copy` gives a copy in another campaign the same pictures, which then change on their own.
- `picture-remove` brings back the initials and the plain head.
- `picture-refused` refuses another type of file, somebody without access and the upload of somebody else.
- `picture-prompt` writes the prompt from name, species, class, level, background and description, and sends exactly what is in the field.
- `picture-secrets` keeps play notes, the sheet of an NPC and everything of an unpublished NPC out of the prompt.
- `picture-generate` shows a preview with `Accept`, `Again` and `Discard`, stops a run and says why one failed. A picture stays until a new one
  replaces it. Studio only.
- `picture-accept` takes the picture the way of an upload, stored on `Save` only. `Back` in the section and a failed upload return to the preview.
- `picture-unavailable` says why no agent can make pictures, and names Codex.

## How to get to it (user POV)

- `Actions for <name>` on the card of a character or on its page, then `Name, avatar and cover…`.
- In the step `Name` of an unfinished character, `Choose avatar and cover`. The dialog has no name field there. Not driven.
- On the sheet, the pen `Edit name, avatar and cover` at the avatar.
- `Choose avatar` or `Replace avatar`, then `Choose the section` with `Use section`, then `Save`. `Choose cover` has no section.
- Cards in `My characters` and in `Characters` of a campaign, the page, `Members`, the tabs `Encounter`, `NPCs` and `Characters` of a running session, the side panel that a
  fighter opens, and the article of an NPC with a character.
- Studio: `Generate` next to each upload in `Name, avatar and cover`, then `Create picture`. The web app has upload only.

## Driving it with verify.ts

Preconditions: `create-character` and `invite-players` have passed on this launch. The character `Bruna Wick` has no pictures and the
campaign has no character of that name.

- **Without pictures** the initials stand on the card.

```steps player
signin
click link /^The Dimming Lamps/
click in navigation "Campaign modes" link "Characters"
see h1 "Characters"
click button "Assign my character"
click in dialog "Assign my character" combobox "Character"
click option "Bruna Wick"
click in dialog "Assign my character" button "Assign character"
see link ="Bruna Wick"
see in list "Characters" text ="BW"
```

- **Choose the section** of a picture of 1024 pixels. Zoom 2 leaves 512, the drag moves to the upper left corner, the slider back to the right.

```steps player
settle
click button "Actions for Bruna Wick"
click menuitem "Name, avatar and cover…"
upload in dialog "Name, avatar and cover" button "Choose avatar" "src/studio/build/icon.png"
see dialog "Choose the section"
settle
fill slider "Zoom" "2"
drag in dialog "Choose the section" presentation by 1000 1000
value slider "Horizontal position" "0"
value slider "Vertical position" "0"
fill slider "Horizontal position" "1"
value slider "Horizontal position" "1"
shot crop
size 375 812
see button "Use section"
shot crop-phone
size 1440 900
click button "Use section"
see in dialog "Name, avatar and cover" button "Replace avatar"
```

- **Cancel** stores nothing.

```steps player
upload in dialog "Name, avatar and cover" button "Choose cover" "src/studio/build/icon.png"
see in dialog "Name, avatar and cover" button "Replace cover"
click in dialog "Name, avatar and cover" button "Cancel"
gone dialog "Name, avatar and cover"
reload
see in list "Characters" text ="BW"
graphql { myCharacters { name images { avatarImageId coverImageId } } }
answer "\"avatarImageId\": null"
answer "\"coverImageId\": null"
```

- **Save both.** A file of another type changes nothing. They survive a reload.

```steps player
settle
click button "Actions for Bruna Wick"
click menuitem "Name, avatar and cover…"
upload in dialog "Name, avatar and cover" button "Choose avatar" "README.md"
see first text ="The image could not be uploaded"
see in dialog "Name, avatar and cover" button "Choose avatar"
upload in dialog "Name, avatar and cover" button "Choose avatar" "src/studio/build/icon.png"
see dialog "Choose the section"
settle
fill slider "Zoom" "2"
drag in dialog "Choose the section" presentation by 1000 1000
value slider "Horizontal position" "0"
click button "Use section"
see in dialog "Name, avatar and cover" button "Replace avatar"
upload in dialog "Name, avatar and cover" button "Choose cover" "src/studio/build/icon.png"
see in dialog "Name, avatar and cover" button "Replace cover"
upload in dialog "Name, avatar and cover" button "Replace cover" "README.md"
see first text ="The image could not be uploaded"
settle
shot dialog
click in dialog "Name, avatar and cover" button "Save"
gone dialog "Name, avatar and cover"
reload
see link ="Bruna Wick"
graphql { myCharacters { id name images { avatarImageId coverImageId } } }
keep bruna myCharacters "Bruna Wick" id
keep avatar myCharacters "Bruna Wick" images avatarImageId
keep cover myCharacters "Bruna Wick" images coverImageId
picture list "Characters" "512x512 <avatar>"
gone in list "Characters" text ="BW"
shot cards
click in navigation "Areas" link "My characters"
see h1 "My characters"
picture list "Characters" "512x512 <avatar>"
click link ="Bruna Wick"
see h1 "Bruna Wick"
picture main "512x512 <avatar>"
picture main "1024x1024 <cover>"
settle
shot head
size 375 812
see h1 "Bruna Wick"
shot head-phone
size 1440 900
```

- **The name,** from the pen at the avatar. An empty one is refused at the field. A level-up that is open keeps neither the old name when it
  is saved nor when it is discarded.

```steps player
click button "Level up"
see h1 "Level up"
gone textbox "What is your character called?"
see h2 "Class"
click button ="Next"
see h2 ="Hit Points"
click radio /^Average/
click button ="Next"
see h2 ="Features"
see text ="Saved"
settle
goto /characters/<bruna>
see h1 "Bruna Wick"
click button "Edit name, avatar and cover"
fill in dialog "Name, avatar and cover" textbox "Character name" ""
click in dialog "Name, avatar and cover" button "Save"
see text "Give the character a name."
fill in dialog "Name, avatar and cover" textbox "Character name" "Bruna Wickham"
click in dialog "Name, avatar and cover" button "Save"
gone dialog "Name, avatar and cover"
see h1 "Bruna Wickham"
click button "Discard"
gone button "Discard"
reload
see h1 "Bruna Wickham"
graphql query { character(id: "<bruna>") { name } }
answer "Bruna Wickham"
shot renamed
click button "Edit name, avatar and cover"
fill in dialog "Name, avatar and cover" textbox "Character name" "Bruna Wick"
click in dialog "Name, avatar and cover" button "Save"
gone dialog "Name, avatar and cover"
see h1 "Bruna Wick"
```

- **The game master sees them** in the list, the members, a fight and the side panel.

```steps gm
signin
click link /^The Dimming Lamps/
click in navigation "Campaign modes" link "Characters"
picture list "Characters" "512x512 <avatar>"
click in navigation "Campaign modes" link "Members"
see h1 "Members"
see in list "Characters of Paul Player" link "Bruna Wick"
picture list "Characters of Paul Player" "512x512 <avatar>"
settle
shot members
size 375 812
see in list "Characters of Paul Player" link "Bruna Wick"
scroll in list "Characters of Paul Player" link "Bruna Wick"
shot members-phone
size 1440 900
mcp list_campaigns
keep lamps "The Dimming Lamps" id
mcp create_session {"campaignId":"<lamps>","title":"Lantern night"}
keep night id
mcp create_encounter {"campaignId":"<lamps>","title":"Ambush at the lamps","sessionId":"<night>"}
keep ambush id
click in navigation "Campaign modes" link "Sessions"
click first link /Lantern night/
click link "Run session"
click button "Run initiative: Ambush at the lamps"
click button "Start the fight"
picture first listitem "Bruna Wick" "512x512 <avatar>"
settle
shot fight
click in list "Fighters of Bruna Wick" link "Bruna Wick"
picture complementary "Tool: Details" "512x512 <avatar>"
settle
shot side-panel
click in complementary "Tool: Details" button ="Close"
gone complementary "Tool: Details"
```

- **The game master replaces the avatar.** The cover stays.

```steps gm
click in navigation "Campaign modes" link "Characters"
settle
click button "Actions for Bruna Wick"
click menuitem "Name, avatar and cover…"
upload in dialog "Name, avatar and cover" button "Replace avatar" "src/web/public/apple-touch-icon.png"
see dialog "Choose the section"
click button "Use section"
click in dialog "Name, avatar and cover" button "Save"
gone dialog "Name, avatar and cover"
reload
graphql query { character(id: "<bruna>") { images { avatarImageId coverImageId } } }
keep replaced character images avatarImageId
lacks "null"
picture list "Characters" "180x180 <replaced>"
graphql query { character(id: "<bruna>") { images { coverImageId } } }
keep coverAfter character images coverImageId
click link ="Bruna Wick"
picture main "180x180 <replaced>"
picture main "1024x1024 <cover>"
```

- **A copy keeps both.** Removing the avatar of the copy leaves the original.

```steps player
mcp create_world {"kind":"Own","name":"Ossery"}
keep ossery id
mcp create_campaign {"worldId":"<ossery>","name":"The Paper Moon","ruleSystemId":"dnd-2024"}
keep moon id
goto /characters
settle
click button "Actions for Bruna Wick"
click menuitem "Copy to another campaign…"
see in dialog "Copy Bruna Wick to another campaign" combobox "Campaign"
text in dialog "Copy Bruna Wick to another campaign" combobox "Campaign" "The Paper Moon"
click in dialog "Copy Bruna Wick to another campaign" button "Copy character"
gone dialog "Copy Bruna Wick to another campaign"
settle
goto /
click in region "I lead" link /^The Paper Moon/
click in navigation "Campaign modes" link "Characters"
picture list "Characters" "180x180 <replaced>"
click link ="Bruna Wick"
picture main "180x180 <replaced>"
picture main "1024x1024 <cover>"
settle
click button "Actions for Bruna Wick"
click menuitem "Name, avatar and cover…"
click in dialog "Name, avatar and cover" button "Remove avatar"
click in dialog "Name, avatar and cover" button "Save"
gone dialog "Name, avatar and cover"
reload
see h1 "Bruna Wick"
see text ="BW"
picture main "1024x1024 <cover>"
graphql query { character(id: "<bruna>") { images { avatarImageId } } }
keep original character images avatarImageId
settle
click button "Actions for Bruna Wick"
click menuitem "Delete"
see h1 "Characters"
goto /characters
click link ="Bruna Wick"
picture main "180x180 <original>"
```

- **Refused.** Somebody without access reads and changes nothing, and nobody takes the upload of somebody else.

```steps admin
refused "404" http GET /images/<cover>
refused "404" http GET /images/<replaced>
refused /[Nn]ot found/ graphql mutation { changeCharacterImages(input: {id: "<bruna>", images: {}}) { errors { ... on Error { message } } } }
```

```steps player
refused /[Nn]ot found/ graphql mutation { changeCharacterImages(input: {id: "<bruna>", images: {avatarImageId: "<replaced>", coverImageId: "<replaced>"}}) { errors { ... on Error { message } } } }
graphql query { character(id: "<bruna>") { images { avatarImageId coverImageId } } }
answer /"coverImageId": "[0-9a-f-]{36}"/
http GET /images/<replaced>
```

- **Out of the campaign** the game master reads the own upload only.

```steps player
settle
click button "Actions for Bruna Wick"
click menuitem "Take out of the campaign"
see first text ="Took Bruna Wick out of The Dimming Lamps"
settle
```

```steps gm
refused "404" http GET /images/<cover>
http GET /images/<replaced>
click in navigation "Campaign modes" link "Members"
see h1 "Members"
gone list "Characters of Paul Player"
click in navigation "Campaign modes" link "Sessions"
click first link /Lantern night/
see h2 "Lantern night"
click button "Delete Lantern night"
gone link /Lantern night/
mcp delete_encounter {"encounterId":"<ambush>"}
```

- **Remove both.** The initials and the plain head are back. The removed pictures are still stored for who uploaded them.

```steps player
reload
settle
click button "Actions for Bruna Wick"
click menuitem "Name, avatar and cover…"
click in dialog "Name, avatar and cover" button "Remove avatar"
click in dialog "Name, avatar and cover" button "Remove cover"
click in dialog "Name, avatar and cover" button "Save"
gone dialog "Name, avatar and cover"
reload
see h1 "Bruna Wick"
see text ="BW"
gone in main presentation
graphql query { character(id: "<bruna>") { images { avatarImageId coverImageId } } }
answer "\"avatarImageId\": null"
answer "\"coverImageId\": null"
http GET /images/<cover>
http GET /images/<avatar>
refused "404" http GET /images/<replaced>
settle
shot removed
goto /
click in region "I lead" link /^The Paper Moon/
click link "Campaign settings"
click in region "Danger zone" button "Delete campaign"
see h1 "Campaigns"
```

- **No button in the web app.**

```steps player on web
signin
goto /characters
settle
click button "Actions for Bruna Wick"
click menuitem "Name, avatar and cover…"
see in dialog "Name, avatar and cover" button "Choose avatar"
see in dialog "Name, avatar and cover" button "Choose cover"
gone button /^Generate/
click in dialog "Name, avatar and cover" button "Cancel"
```

- **A character to generate for,** an unfinished one with a class, a background, a species and a description.

```steps player on studio
signin
goto /characters
click button "Create character"
click in dialog "New character" button "Create character"
see h2 ="Name"
fill textbox "What is your character called?" "Mira Fen"
click button "Next"
see h2 "Class"
click radio "Wizard"
see region "Wizard"
click button "Next"
see h2 "Origin: Background"
click radio "Sage"
see region "Sage"
click button "Next"
see h2 "Origin: Species"
click radio "Elf"
see region "Elf"
click button "Next"
see h2 "Ability Scores"
click button "Next"
see h2 "Equipment"
click button "Next"
see h2 "Spells"
click button "Next"
see h2 "Details"
fill textbox "Appearance" "Silver braids and a patched blue cloak."
fill textbox "Backstory" "Grew up among the lamp keepers."
see text ="Saved"
settle
goto /characters
see link ="Mira Fen"
graphql { myCharacters { id name } }
keep mira myCharacters "Mira Fen" id
```

- **The prompt** is filled with what the app knows. Nothing runs before `Create picture`, and an empty prompt cannot be sent.

```steps player on studio
click button "Actions for Mira Fen"
click menuitem "Name, avatar and cover…"
see in dialog "Name, avatar and cover" button "Generate cover"
click button "Generate avatar"
value textbox "Prompt" /Name: Mira Fen[\s\S]*Class: Wizard[\s\S]*Background: Sage[\s\S]*Species: Elf[\s\S]*Level: 1[\s\S]*Silver braids[\s\S]*lamp keepers/
see text "Codex makes the picture."
shot prompt
size 375 812
see button "Create picture"
shot prompt-phone
size 1440 900
fill textbox "Prompt" ""
see text "Write what the picture should show."
disabled button "Create picture"
fill textbox "Prompt" "A ferry guide under a red moon"
```

- **Working, Stop and closing.** Both end the program, so the next run is not refused as busy.

```steps player on studio
click button "Create picture"
see text "The agent is making the picture."
see button "Stop"
settle
shot working
click button "Stop"
see button "Create picture"
value textbox "Prompt" "A ferry guide under a red moon"
gone heading "Preview"
click button "Create picture"
see text "The agent is making the picture."
click in dialog "Generate avatar" button "Close"
gone dialog "Generate avatar"
click button "Actions for Mira Fen"
click menuitem "Name, avatar and cover…"
click button "Generate avatar"
fill textbox "Prompt" "A ferry guide [used-up]"
```

- **A failed run** says why and keeps the prompt.

```steps player on studio
click button "Create picture"
see text "The quota of your account is used up."
value textbox "Prompt" "A ferry guide [used-up]"
fill textbox "Prompt" "A ferry guide [no-picture]"
click button "Create picture"
see text "The agent delivered no picture."
value textbox "Prompt" "A ferry guide [no-picture]"
shot failed
```

- **Preview, Again and Discard.** The agent gets exactly the changed text. The picture survives an `Again` that is stopped or fails. Discard
  changes nothing.

```steps player on studio
fill textbox "Prompt" "A ferry guide under a red moon"
click button "Create picture"
see heading "Preview"
see img "Generated avatar"
uncut img "Generated avatar"
prompt
answer "A ferry guide under a red moon"
lacks "Mira Fen"
lacks "[no-picture]"
shot preview-avatar
size 375 812
see button "Accept"
uncut img "Generated avatar"
shot preview-avatar-phone
size 1440 900
fill textbox "Prompt" "A ferry guide at dawn"
click button "Again"
see text "The agent is making the picture."
see heading "Preview"
prompt
answer "A ferry guide at dawn"
lacks "red moon"
click button "Again"
see text "The agent is making the picture."
click button "Stop"
see heading "Preview"
see img "Generated avatar"
fill textbox "Prompt" "A ferry guide [used-up]"
click button "Again"
see text "The agent is making the picture."
see text "The quota of your account is used up."
see heading "Preview"
see img "Generated avatar"
uncut img "Generated avatar"
value textbox "Prompt" "A ferry guide [used-up]"
see button "Accept"
see button "Again"
settle
shot kept-after-failure
size 375 812
see button "Accept"
shot kept-after-failure-phone
size 1440 900
click button "Discard"
see in dialog "Name, avatar and cover" button "Choose avatar"
see in dialog "Name, avatar and cover" button "Choose cover"
```

- **Accept takes the way of an upload.** The avatar goes to the section, the cover is uploaded at once, and the character changes with `Save`.

```steps player on studio
click button "Generate avatar"
click button "Create picture"
see heading "Preview"
click button "Accept"
see dialog "Choose the section"
click button "Back"
see heading "Preview"
see img "Generated avatar"
click button "Accept"
see dialog "Choose the section"
click button "Use section"
see in dialog "Name, avatar and cover" button "Replace avatar"
click button "Generate cover"
value textbox "Prompt" /^A wide cover picture/
click button "Create picture"
see heading "Preview"
see img "Generated cover"
uncut img "Generated cover"
shot preview-cover
size 375 812
see button "Accept"
uncut img "Generated cover"
shot preview-cover-phone
size 1440 900
click button "Accept"
see in dialog "Name, avatar and cover" button "Replace cover"
graphql query { character(id: "<mira>") { images { avatarImageId coverImageId } } }
answer "\"avatarImageId\": null"
answer "\"coverImageId\": null"
shot accepted
click in dialog "Name, avatar and cover" button "Save"
gone dialog "Name, avatar and cover"
reload
graphql query { character(id: "<mira>") { images { avatarImageId coverImageId } } }
lacks "null"
picture list "Current characters" "512x512"
click link ="Mira Fen"
picture main "512x512"
picture main "1024x1024"
click button "Actions for Mira Fen"
click menuitem "Delete"
see h1 "My characters"
```

- **Play notes stay out of the prompt.**

```steps player on studio
goto /characters
click link ="Bruna Wick"
click tab "Notes"
click button "Add notes"
fill textbox "Notes" "Owes the ferryman nine wicks."
click button ="Save"
see text "Owes the ferryman nine wicks."
settle
reload
see text "Owes the ferryman nine wicks."
settle
click button "Actions for Bruna Wick"
click menuitem "Name, avatar and cover…"
click button "Generate avatar"
value textbox "Prompt" /Name: Bruna Wick/
click button "Create picture"
see heading "Preview"
prompt
answer "Name: Bruna Wick"
lacks "ferryman"
click button "Discard"
click in dialog "Name, avatar and cover" button "Cancel"
click button "Change Notes"
fill textbox "Notes" ""
click button ="Save"
see button "Add notes"
gone text "Owes the ferryman nine wicks."
settle
```

- **Switched off.** The dialog names Codex and what to do. Switched on again, the explanation is gone.

```steps player on studio
goto /settings/agent
click switch "Use Codex"
settle
goto /characters
settle
click button "Actions for Bruna Wick"
click menuitem "Name, avatar and cover…"
click button "Generate avatar"
see text "Codex can make pictures, but it is switched off. Switch it on under Settings > Agent."
disabled button "Create picture"
shot unavailable
size 375 812
see text "Codex can make pictures, but it is switched off."
shot unavailable-phone
size 1440 900
click button "Back"
click in dialog "Name, avatar and cover" button "Cancel"
goto /settings/agent
click switch "Use Codex"
settle
goto /characters
settle
click button "Actions for Bruna Wick"
click menuitem "Name, avatar and cover…"
click button "Generate avatar"
see text "Codex makes the picture."
gone text "it is switched off"
click button "Back"
click in dialog "Name, avatar and cover" button "Cancel"
```

- **The character of an NPC.** While the article is not published the prompt says nothing about it, then its name and appearance.
  Species, class and level of its sheet are never in it.

```steps gm on studio
signin
goto /
click link /^The Dimming Lamps/
click in navigation "Campaign modes" link "Plan"
click in navigation "Planning" link "NPCs"
see h1 "NPCs"
click button "New NPC"
fill in form "New NPC" textbox /^Name/ "Old Sallow"
click in form "New NPC" button "Create"
see h2 "Old Sallow"
click button ="Edit"
fill textbox "Appearance" "A lantern pole and a yellow scarf."
fill textbox "Secret" "Waters the lamp oil."
click button ="Save"
see h2 "Old Sallow"
click button "Create character sheet"
see h2 ="Name"
click button "Next"
see h2 "Class"
click radio "Rogue"
see region "Rogue"
click button "Next"
see h2 "Origin: Background"
click radio "Sage"
see region "Sage"
click button "Next"
see h2 "Origin: Species"
click radio "Elf"
see region "Elf"
settle
click in main link "Character page"
see h1 "Old Sallow"
click button "Actions for Old Sallow"
click menuitem "Name, avatar and cover…"
click button "Generate avatar"
value textbox "Prompt" "A portrait of this character from a tabletop role-playing game."
click button "Create picture"
see heading "Preview"
prompt
answer "A portrait of this character from a tabletop role-playing game."
lacks "Rogue"
lacks "Elf"
lacks "Sage"
lacks "Level"
lacks "Sallow"
lacks "lantern pole"
lacks "lamp oil"
click button "Discard"
click in dialog "Name, avatar and cover" button "Cancel"
click link "Back to the NPC"
see h2 "Old Sallow"
click button ="Publish"
see button "Change status: Published"
settle
click in region ="Stat block" link "Old Sallow"
see h1 "Old Sallow"
click in main link "Character page"
see h1 "Old Sallow"
click button "Actions for Old Sallow"
click menuitem "Name, avatar and cover…"
click button "Generate avatar"
value textbox "Prompt" /Name: Old Sallow[\s\S]*yellow scarf/
click button "Create picture"
see heading "Preview"
prompt
answer "A lantern pole and a yellow scarf."
lacks "Rogue"
lacks "Elf"
lacks "Sage"
lacks "Level"
lacks "lamp oil"
click button "Discard"
click in dialog "Name, avatar and cover" button "Cancel"
click link "Back to the NPC"
see h2 "Old Sallow"
click in complementary "Details" button "Delete"
gone in list "NPCs" link /^Old Sallow/
settle
```

## Gotchas

- A square picture leaves no free space at zoom 1: both position sliders are disabled until `Zoom` is above 1.
- The crop stage has no name. Its picture is the only `presentation` in the dialog `Choose the section`.
- The avatar is hidden from assistive technology. Prove it with `picture`, and the initials with `text`.
- `Lantern night`, its encounter, the copy and `The Paper Moon` are deleted again, so that the later journeys find the campaign as before.
- Not driven: the article of an NPC with a character, an unfinished character, a picture over 2 MB, and the card of a second player.
  Of these, generating drives an unfinished character and an NPC with a character.
- The blocks `on studio` need macOS: Codex works without access to files only there.
- The agent that makes pictures is the stand-in `tooling/verify/fake-agents/codex`. A run takes about three seconds, and one launch has 20 pictures.
  `[used-up]` or `[no-picture]` in the prompt makes it fail.
- `prompt` answers with the last prompt the stand-in got. Wait for the working state or the preview first.
- Not driven: the other reasons that no agent can make pictures, and a run that takes too long.
