# Keep secrets on a character

A player writes down what nobody else knows about the character. Neither the other players nor the game master read it or hear that it exists,
until the player shares it with the game master.

## Sub-features

- `secret-write` adds a secret with a title and a text, changes it, and calls one without a title "Untitled".
- `secret-private` keeps it from the game master and the fellow players, on the page, over GraphQL and over MCP.
- `secret-share` shows it to the game masters of the campaign and tells them in the bell. "Stop sharing" takes both back.
- `secret-delete` deletes at once, and `Undo` brings the secret back to its place.
- `secret-filter` shows only the secrets, with an address that opens their tab.
- `secret-command` starts a new one from the command bar, which never names a secret.
- `secret-leave` makes everything private again when the character leaves the campaign.

## How to get to it (user POV)

- The page of a character: the last group `Secrets` in the tab with the notes. Without such a tab it stands under the sheet.
- Command bar on the page of a character: `Add secret`.
- The game master: the bell, `<player> shared a secret of <character> with you`, or the same group.
- The side panel `Details` of a character. Not driven.

## Driving it with verify.ts

Preconditions: none. It installs the invented rule system `salt-ledger` and creates a world and a campaign of its own, with `admin` as a
fellow player.

- **Prepare** the campaign and the character.

```steps admin
http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/salt-ledger
answer /"status": "(imported|updated|unchanged)"/
```

```steps gm
mcp create_world {"kind":"Own","name":"Gull Spit"}
keep spit id
mcp create_campaign {"worldId":"<spit>","name":"The Silent Tide","ruleSystemId":"salt-ledger"}
graphql { myCampaigns { id name } }
keep silent myCampaigns "The Silent Tide" id
graphql mutation { inviteToCampaign(input: { id: "<silent>", invitee: { name: "Paul" }, role: PLAYER }) { campaign { membership { invitations { token } } } errors { ... on Error { message } } } }
keep firstToken inviteToCampaign campaign membership invitations 0 token
```

```steps player
graphql mutation { acceptInvitation(input: { token: "<firstToken>" }) { errors { ... on Error { message } } } }
```

```steps gm
graphql mutation { inviteToCampaign(input: { id: "<silent>", invitee: { name: "Ada" }, role: PLAYER }) { campaign { membership { invitations { token } } } errors { ... on Error { message } } } }
keep secondToken inviteToCampaign campaign membership invitations 0 token
```

```steps admin
graphql mutation { acceptInvitation(input: { token: "<secondToken>" }) { errors { ... on Error { message } } } }
```

```steps player
signin
size 1440 900
goto /settings/appearance
click radio "Dark"
goto /campaigns/<silent>/characters
click button "Create character"
see h2 ="Name"
fill textbox "What is your character called?" "Isolde Fenwright"
click button "Next"
see h2 "Kin"
click radio /^Pitfolk/
click button "Next"
see h2 "About you"
click radio "Ebb"
click button "Next"
see h2 "Review"
settle
click button "Finish"
see h1 "Isolde Fenwright"
settle
graphql { myCharacters { id name } }
keep isolde myCharacters "Isolde Fenwright" id
mcp list_my_characters
keep isoldePlain "Isolde Fenwright" id
```

- **Write a secret.** The focus goes to the title and back to the button. Only the player sees it.

```steps player
click tab "Jottings"
text radiogroup "Filter sections" /^All\s*Loose leaves\s*Debtors\s*Salt routes\s*Omens\s*Secrets$/
above region "Omens" region "Secrets"
click button ="Add secret"
focused textbox "Title"
disabled button ="Save"
fill textbox "Title" "The drowned oath"
fill textbox "Text" "Sworn to the **tide queen**, who still collects."
axe main
scroll button ="Save"
shot editor-dark
click button ="Save"
gone textbox "Title"
focused button ="Add secret"
see in region "Secrets" h3 "The drowned oath"
see in region "Secrets" text ="tide queen"
see in region "Secrets" text ="Only you see this"
reload
see in region "Secrets" h3 "The drowned oath"
graphql { character(id: "<isolde>") { secrets { id title text isReleased } } }
answer "tide queen"
answer /"isReleased":\s*false/
keep oath character secrets 0 id
```

- **Without a title** it is called "Untitled". Changing keeps the place, cancelling keeps the text.

```steps player
click button ="Add secret"
fill textbox "Text" "Three crowns owed to the ferryman."
click button ="Save"
see in region "Secrets" h3 ="Untitled"
click button ="Change Untitled"
focused textbox "Title"
fill textbox "Title" "The debt"
press "Enter"
gone textbox "Title"
focused button ="Change The debt"
press "Enter"
fill textbox "Title" "Never mind"
click button "Cancel"
focused button ="Change The debt"
click button ="Change The debt"
fill-times textbox "Title" 121 "x"
see text "1 character too long"
disabled button ="Save"
click button "Cancel"
see in region "Secrets" h3 ="The debt"
```

- **A draft** survives the tab and the filter.

```steps player
click button ="Add secret"
fill textbox "Title" "The heir"
click tab "Accounts"
gone textbox "Title"
click tab "Jottings"
value textbox "Title" "The heir"
click radio "Omens"
gone textbox "Title"
click radio "Secrets"
url "section=_secrets"
gone region "Omens"
value textbox "Title" "The heir"
click button "Cancel"
click radio "All"
```

- **Private.** The game master and a fellow player learn nothing, on the page, over GraphQL and over MCP. An agent of the player does not
  read it either.

```steps gm
signin
size 1440 900
goto /campaigns/<silent>/characters/<isolde>?tab=jottings&section=_secrets
see region "Omens"
gone region "Secrets"
gone radio "Secrets"
gone button "Add secret"
gone text /[Ss]ecret/
graphql { character(id: "<isolde>") { name secrets { title text } } }
answer "Isolde Fenwright"
answer /"secrets":\s*\[\s*\]/
mcp get_character {"characterId":"<isoldePlain>"}
answer "Isolde Fenwright"
lacks "oath"
lacks "tide queen"
graphql { notificationCenter { notifications { kind } } }
lacks "SECRET_RELEASED"
refused /[Nn]ot found/ graphql mutation { setCharacterSecretRelease(input: { id: "<oath>", isReleased: true }) { errors { ... on Error { message } } } }
```

```steps admin
signin
goto /campaigns/<silent>/characters/<isolde>?section=_secrets
see h1 "Isolde Fenwright"
see tab "Accounts"
gone tab "Jottings"
gone text /[Ss]ecret/
graphql { character(id: "<isolde>") { name secrets { title text } } }
answer /"secrets":\s*\[\s*\]/
```

```steps player
mcp get_character {"characterId":"<isoldePlain>"}
answer "Isolde Fenwright"
lacks "oath"
lacks "tide queen"
```

- **Share one.** The address without a tab opens the secrets. The other one stays private.

```steps player
goto /campaigns/<silent>/characters/<isolde>?section=_secrets
checked radio "Secrets"
gone region "Omens"
click first button "Share with the game master"
see button ="Stop sharing"
focused button ="Stop sharing"
see text ="Shared with the game master"
see text ="Only you see this"
axe main
shot shared-dark
settle
click tab "Accounts"
gone region "Secrets"
```

- **The game master** hears about it in the bell, reads this one secret there and has no button to change it.

```steps gm
reload
click button /^Notifications, \d+ unread$/
shot bell
click in dialog "Notifications" button /^Paul Player shared a secret of Isolde Fenwright with you/
checked radio "Secrets"
see in region "Secrets" h3 "The drowned oath"
see in region "Secrets" text ="Shared with you"
gone in region "Secrets" button
gone text "The debt"
axe main
shot game-master
graphql { character(id: "<isolde>") { secrets { title } } notificationCenter { notifications { kind session { title } character { name } } } }
answer "The drowned oath"
lacks "The debt"
answer "SECRET_RELEASED"
mcp get_character {"characterId":"<isoldePlain>"}
lacks "oath"
```

```steps admin
reload
see h1 "Isolde Fenwright"
gone text /[Ss]ecret/
graphql { character(id: "<isolde>") { secrets { title } } }
lacks "oath"
```

- **Take it back.** The game master finds neither the secret nor the notification any more.

```steps player
click tab "Jottings"
click button ="Stop sharing"
gone button ="Stop sharing"
gone text ="Shared with the game master"
settle
```

```steps gm
reload
see tab "Jottings"
gone text /[Ss]ecret/
graphql { character(id: "<isolde>") { name secrets { title } } notificationCenter { notifications { kind } } }
answer /"secrets":\s*\[\s*\]/
lacks "SECRET_RELEASED"
click button /^Notifications/
see dialog "Notifications"
gone in dialog "Notifications" button /shared a secret/
press "Escape"
```

- **Delete and undo.** The message does not name the secret, and it comes back to its place.

```steps player
click radio "All"
click button ="Delete The drowned oath"
gone h3 "The drowned oath"
focused button ="Change The debt"
see text ="Deleted the secret"
click last button "Undo"
see h3 "The drowned oath"
above h3 "The drowned oath" h3 "The debt"
reload
above h3 "The drowned oath" h3 "The debt"
```

- **From the command bar**, in another tab. No command names a secret.

```steps player
click tab "Accounts"
press "ControlOrMeta+Shift+p"
see dialog "Command bar"
type "Add secret"
click in dialog "Command bar" option /Add secret/
focused textbox "Title"
url "tab=jottings"
click button "Cancel"
focused button ="Add secret"
press "ControlOrMeta+Shift+p"
see dialog "Command bar"
type "drowned oath"
settle
gone in dialog "Command bar" option /drowned oath/
press "Escape"
gone dialog "Command bar"
```

- **On a phone,** with a long title: nothing scrolls sideways, and a finger finds every button.

```steps player
graphql mutation { createCharacterSecret(input: { characterId: "<isolde>", title: "Why the Saltmarshwadersbrinegathererskinsfolkassembly never forgave the house of Fenwright", text: "They *know*." }) { characterSecret { id } errors { ... on Error { message } } } }
answer /"errors":\s*null/
click first button "Share with the game master"
see button ="Stop sharing"
settle
reload
click radio "Secrets"
size 768 900
settle
unscrolled main
shot medium-dark
size 375 812
touch on
settle
unscrolled main
tappable button ="Change The debt"
tappable button ="Delete The debt"
tappable button ="Stop sharing"
tappable first button "Share with the game master"
tappable button ="Add secret"
shot phone-dark
size 320 800
settle
unscrolled main
click button ="Change The debt"
unscrolled main
tappable-field textbox "Title"
tappable button ="Save"
tappable button "Cancel"
shot phone-editor
click button "Cancel"
touch off
size 1440 900
settle
```

- **In German,** light.

```steps player
goto /settings/appearance
click radio "Light"
click combobox "Language"
click option "Deutsch"
see h1 "Einstellungen"
settle
goto /campaigns/<silent>/characters/<isolde>?section=_secrets
see h2 "Geheimnisse"
see text ="Für die Spielleitung freigegeben"
see first text ="Nur du siehst das"
see button ="Freigabe zurücknehmen"
see first button ="Für Spielleitung freigeben"
see button ="The debt löschen"
see button ="Geheimnis hinzufügen"
axe tabpanel
shot wide-german-light
size 375 812
settle
unscrolled main
shot phone-german-light
size 1440 900
goto /settings/appearance
click combobox "Sprache"
click option "English"
see h1 "Settings"
click radio "Dark"
```

- **Out of the campaign** everything is private again, and stays so in the next one.

```steps player
goto /campaigns/<silent>/characters/<isolde>?section=_secrets
see button ="Stop sharing"
click button "Actions for Isolde Fenwright"
click menuitem "Take out of the campaign"
url /(:\d+|html#)\/characters\/[^?]+\?section=_secrets$/
see first text ="Only you see this"
gone button ="Stop sharing"
gone button "Share with the game master"
gone text ="Shared with the game master"
shot left-campaign
click last button "Undo"
see first button "Share with the game master"
gone button ="Stop sharing"
settle
graphql { character(id: "<isolde>") { currentCampaign { campaignId } secrets { isReleased } } }
answer "campaignId"
lacks /"isReleased":\s*true/
```

```steps gm
graphql { character(id: "<isolde>") { name secrets { title } } notificationCenter { notifications { kind } } }
answer "Isolde Fenwright"
answer /"secrets":\s*\[\s*\]/
lacks "SECRET_RELEASED"
```

## Gotchas

- The text is a Markdown field without a value: read it with `text`, not `value`. The title is a normal field.
- `admin` plays here. The realm role gives no right to a secret.
- The page of a game master that is already open changes with the next load, or when the notification is opened.
- Printing leaves the secrets out, also the browser's own print of the page (component tests).
- Without a sheet, or for a character that is not finished, the secrets stand below what the page shows instead.
- Not driven: a rule system without a tab for notes or that cannot run and a character that is not finished (component tests), a new player or an
  NPC instead of the author, a copy or a deleted character, a deleted campaign and a game master who became a player (server tests).
