# Bring a character into a campaign

A player brings a character into a campaign, where the game master sees and changes it. A game master can also create a character and hand it to a player.

## Sub-features

- `character-assign` brings an own character into the campaign.
- `character-gm-view` lets the game master read and change it.
- `character-gm-create` creates a character without a player.
- `character-change-owner` hands it to a player.
- `character-empty-shell` saves a named character for a player who finishes it.
- `character-delete-undo` deletes and restores it.
- `character-leave` takes a character out and ends the access of the game master.

## How to get to it (user POV)

- Campaign, `Characters`, then `Assign my character` or `Create character`.
- `Actions for <name>` on the card and on the page: `Name, avatar and cover…` (see `character-pictures.md`), `Change player…`,
  `Copy to another campaign…`, `Take out of the campaign`, `Delete`.
- Command bar: `Go to campaign characters`.

## Driving it with verify.ts

Preconditions: `create-character` and `invite-players` have passed on this launch. The campaign has no characters.

- **Assign it.**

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
```

- **The game master sees and changes it,** and creates another one without a player.

```steps gm
signin
click link /^The Dimming Lamps/
click in navigation "Campaign modes" link "Characters"
text list "Characters" "Played by Paul Player"
click link ="Bruna Wick"
see h1 "Bruna Wick"
see button "Edit name, avatar and cover"
text region "Campaign history" "The Dimming Lamps"
fill spinbutton "Amount" "5"
click button "Set temporary"
text region "Hit Points" ", 5 temporary"
settle
shot gm-sheet
click in navigation "Campaign modes" link "Characters"
click button "Create character"
see h2 ="Name"
see combobox "Who plays this character?"
click in navigation "Campaign modes" link "Characters"
text list "Characters" "No player yet"
```

- **The player** sees the change, but not the character of nobody.

```steps player
reload
see link ="Bruna Wick"
gone link ="Unnamed character"
click link ="Bruna Wick"
text region "Hit Points" ", 5 temporary"
```

- **Hand it over.**

```steps gm
click button "Actions for Unnamed character"
click menuitem "Change player…"
click in dialog "Change the player of Unnamed character" combobox "Player"
click option "Paul Player"
click in dialog "Change the player of Unnamed character" button "Save"
gone text "No player yet"
```

- **Delete it.** The new owner sees it, deletes it, takes that back and deletes it again.

```steps player
click in navigation "Campaign modes" link "Characters"
reload
see link ="Unnamed character"
click button "Actions for Unnamed character"
click menuitem "Delete"
gone link ="Unnamed character"
click button "Undo"
see link ="Unnamed character"
settle
reload
see link ="Unnamed character"
click button "Actions for Unnamed character"
click menuitem "Delete"
gone link ="Unnamed character"
settle
reload
see link ="Bruna Wick"
gone link ="Unnamed character"
graphql { myCharacters { name viewerIsOwner currentCampaign { name } assignments { endedAt } } }
answer "The Dimming Lamps"
lacks "\"name\": null"
mcp list_my_characters
keep brunaPlain "Bruna Wick" id
```

- **An empty shell.** The game master names a character, picks the player in the first step and leaves the rest to them.

```steps gm
click in navigation "Campaign modes" link "Characters"
click button "Create character"
see h2 ="Name"
click button "Save as empty shell"
see text "Give the character a name."
fill textbox "What is your character called?" "Jory Flint"
click combobox "Who plays this character?"
click option "Paul Player"
see text ="Saved"
axe main
shot shell
click button "Save as empty shell"
see text ="The draft of Jory Flint is saved."
see link ="Jory Flint"
```

```steps player
reload
click link /^Continue Jory Flint/
see h2 ="Name"
see h1 "Jory Flint"
gone combobox "Who plays this character?"
gone button "Save as empty shell"
click button "Next"
see h2 ="Class"
click radio "Fighter"
click button "Save and close"
see text ="The draft of Jory Flint is saved."
graphql { myCharacters { name viewerIsOwner draft { stepId state } } }
answer "dnd-2024:class:fighter"
click button "Actions for Jory Flint"
click menuitem "Delete"
gone link ="Jory Flint"
settle
```

- **Leave the campaign.** Until then the game master may read the character over MCP.

```steps gm
mcp get_character {"characterId":"<brunaPlain>"}
answer "Bruna Wick"
```

```steps player
click button "Actions for Bruna Wick"
click menuitem "Take out of the campaign"
gone link ="Bruna Wick"
settle
```

- **Proof.** Afterwards the game master may not.

```steps gm
reload
gone link ="Bruna Wick"
refused /[Nn]ot found/ mcp get_character {"characterId":"<brunaPlain>"}
```

## Gotchas

- `Change player…` is only there for a character that was created in this campaign, never for an assigned one.
- A game master may change and delete the character of a player while it is in the campaign.
- `Copy to another campaign…` is not driven here, `character-pictures` does it.
- `Unnamed character` needs `=`, because `Continue Unnamed character` matches too.
