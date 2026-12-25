# Give a character an avatar and a cover

Whoever may edit a character gives it an avatar, shown round, and a cover behind the head of its page. Everybody who may see the character
sees them.

## Sub-features

- `picture-upload` stores both pictures on `Save`, `Cancel` stores nothing.
- `picture-crop` cuts a square section of the avatar, chosen with sliders or by dragging.
- `picture-shown` shows the avatar in lists, on the page, in the member list, in a fight and in the side panel, and the initials without one.
- `picture-replace` lets the game master change the picture of a player.
- `picture-copy` gives a copy in another campaign the same pictures, which then change on their own.
- `picture-remove` brings back the initials and the plain head.
- `picture-refused` refuses another type of file, somebody without access and the upload of somebody else.

## How to get to it (user POV)

- `Actions for <name>` on the card of a character or on its page, then `Avatar and cover…`.
- `Choose avatar` or `Replace avatar`, then `Choose the section` with `Use section`, then `Save`. `Choose cover` has no section.
- Cards in `My characters` and in `Characters` of a campaign, the page, `Members`, the tab `Initiative` of a session, the side panel that a
  fighter opens, and the article of an NPC with a character.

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
click button "Actions for Bruna Wick"
click menuitem "Avatar and cover…"
upload in dialog "Avatar and cover" button "Choose avatar" "src/studio/build/icon.png"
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
see in dialog "Avatar and cover" button "Replace avatar"
```

- **Cancel** stores nothing.

```steps player
upload in dialog "Avatar and cover" button "Choose cover" "src/studio/build/icon.png"
see in dialog "Avatar and cover" button "Replace cover"
click in dialog "Avatar and cover" button "Cancel"
gone dialog "Avatar and cover"
reload
see in list "Characters" text ="BW"
graphql { myCharacters { name images { avatarImageId coverImageId } } }
answer "\"avatarImageId\": null"
answer "\"coverImageId\": null"
```

- **Save both.** A file of another type changes nothing. They survive a reload.

```steps player
click button "Actions for Bruna Wick"
click menuitem "Avatar and cover…"
upload in dialog "Avatar and cover" button "Choose avatar" "README.md"
see first text ="The image could not be uploaded"
see in dialog "Avatar and cover" button "Choose avatar"
upload in dialog "Avatar and cover" button "Choose avatar" "src/studio/build/icon.png"
see dialog "Choose the section"
settle
fill slider "Zoom" "2"
drag in dialog "Choose the section" presentation by 1000 1000
value slider "Horizontal position" "0"
click button "Use section"
see in dialog "Avatar and cover" button "Replace avatar"
upload in dialog "Avatar and cover" button "Choose cover" "src/studio/build/icon.png"
see in dialog "Avatar and cover" button "Replace cover"
upload in dialog "Avatar and cover" button "Replace cover" "README.md"
see first text ="The image could not be uploaded"
settle
shot dialog
click in dialog "Avatar and cover" button "Save"
gone dialog "Avatar and cover"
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
```

- **The game master replaces the avatar.** The cover stays.

```steps gm
click in navigation "Campaign modes" link "Characters"
click button "Actions for Bruna Wick"
click menuitem "Avatar and cover…"
upload in dialog "Avatar and cover" button "Replace avatar" "src/web/public/apple-touch-icon.png"
see dialog "Choose the section"
click button "Use section"
click in dialog "Avatar and cover" button "Save"
gone dialog "Avatar and cover"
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
click button "Actions for Bruna Wick"
click menuitem "Avatar and cover…"
click in dialog "Avatar and cover" button "Remove avatar"
click in dialog "Avatar and cover" button "Save"
gone dialog "Avatar and cover"
reload
see h1 "Bruna Wick"
see text ="BW"
picture main "1024x1024 <cover>"
graphql query { character(id: "<bruna>") { images { avatarImageId } } }
keep original character images avatarImageId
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
click button "Actions for Bruna Wick"
click menuitem "Avatar and cover…"
click in dialog "Avatar and cover" button "Remove avatar"
click in dialog "Avatar and cover" button "Remove cover"
click in dialog "Avatar and cover" button "Save"
gone dialog "Avatar and cover"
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

## Gotchas

- A square picture leaves no free space at zoom 1: both position sliders are disabled until `Zoom` is above 1.
- The crop stage has no name. Its picture is the only `presentation` in the dialog `Choose the section`.
- The avatar is hidden from assistive technology. Prove it with `picture`, and the initials with `text`.
- `Lantern night`, its encounter, the copy and `The Paper Moon` are deleted again, so that the later journeys find the campaign as before.
- Not driven: the article of an NPC with a character, an unfinished character, a picture over 2 MB, and the card of a second player.
