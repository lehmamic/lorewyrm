# Link loot that is typed as text

A game master writes loot as free text, confirms it and gets it linked to the item of the compendium, with its amount, in whatever language the
name is written. A link can be undone.

## Sub-features

- `loot-link` links `3x Spear` to the spear for a German reader, with the amount.
- `loot-link-plural` links `3 Speere`.
- `loot-link-free` keeps a text that names no item.
- `loot-link-ask` asks which item is meant when several have the name.
- `loot-unlink` turns a link into its text again.
- `loot-link-npc` does the same on an NPC.
- `loot-browse` lists every item without a text, loads more while scrolling and says how many there are. Enter alone adds none.

## How to get to it (user POV)

- Encounter, also a new one before `Create`, `Loot` at a row, the field `Add loot`.
- Page of an NPC, `Edit`, the field `Add loot` under `Loot`.

## Driving it with verify.ts

Preconditions: a fresh launch. The seed contains the own stat block `Wax Guard` and the NPC `Tallow`. The language of `gm` changes and is set
back.

- **An encounter with two guards,** for a German reader.

```steps gm
signin
graphql { myCampaigns { id name statblocks { id name } articles { articleId name } } }
keep gid myCampaigns "The Dimming Lamps" id
keep guard myCampaigns "The Dimming Lamps" statblocks "Wax Guard" id
keep tallow myCampaigns "The Dimming Lamps" articles "Tallow" articleId
graphql mutation { createEncounter(input: { campaignId: "<gid>", title: "Spear rack" }) { encounter { id } errors { ... on Error { message } } } }
keep rack createEncounter encounter id
graphql mutation { changeEncounterCombatants(input: { id: "<rack>", combatants: [{ name: "Wax Guard", statblockId: "<guard>", side: ENEMY, quantity: 2 }] }) { errors { ... on Error { message } } } }
answer "\"errors\": null"
graphql mutation { updateMyPreferences(input: { locale: "de" }) { errors { ... on Error { message } } } }
goto /campaigns/<gid>/encounters/<rack>
see h2 "Spear rack"
```

- **Type, confirm, linked.** A text that names nothing stays a text.

```steps gm
click button "Beute: Wax Guard"
text in dialog "Beute von Wax Guard" status "Treffer"
press "Enter"
gone in dialog "Beute von Wax Guard" listitem
press "End"
settle
press "End"
settle
shot loot-browse
fill in dialog "Beute von Wax Guard" combobox "Beute hinzufügen" "3x Spear"
see option /«3x Spear» als 3 × Speer hinzufügen/
shot loot-match
press "Enter"
see in dialog "Beute von Wax Guard" listitem "3 × Speer"
fill in dialog "Beute von Wax Guard" combobox "Beute hinzufügen" "3 Speere"
click option /als 3 × Speer hinzufügen/
fill in dialog "Beute von Wax Guard" combobox "Beute hinzufügen" "Bent spoon"
click option /«Bent spoon» als Freitext/
see in dialog "Beute von Wax Guard" listitem "Bent spoon"
fill in dialog "Beute von Wax Guard" combobox "Beute hinzufügen" "2 Heiltrank"
press "Enter"
text in dialog "Beute von Wax Guard" status "Mehrere Gegenstände heissen so"
shot loot-ask
click option /^2 × Heiltrank\s*Gewöhnlich/
see in dialog "Beute von Wax Guard" listitem "2 × Heiltrank"
click button "2 × Heiltrank entfernen"
gone in dialog "Beute von Wax Guard" listitem "2 × Heiltrank"
axe dialog "Beute von Wax Guard"
shot loot-linked
size 320 700
unscrolled dialog "Beute von Wax Guard"
size 1440 900
```

- **Unlink and reload.** The first of the two spears becomes its text, the other one stays linked.

```steps gm
click first button "Verknüpfung von 3 × Speer lösen"
press "Escape"
click button "Beute: 3 × Speer"
see in list "Beute" link ="Speer"
settle
reload
see h2 "Spear rack"
click button "Beute: 3 × Speer"
see in list "Beute" link ="Speer"
see in list "Beute" first text "3 × Speer"
shot loot-reloaded
graphql { myCampaigns { name encounters { title combatants { loot { entryId text count } } } } }
answer "\"text\": \"3 × Speer\""
answer "\"entryId\": \"dnd-2024:weapon:spear\""
answer "\"count\": 3"
answer "\"text\": \"Bent spoon\""
```

- **The same on an NPC.**

```steps gm
goto /campaigns/<gid>/articles/<tallow>
see h2 "Tallow"
click button ="Bearbeiten"
fill combobox "Beute hinzufügen" "3x Spear"
click option /«3x Spear» als 3 × Speer hinzufügen/
see in list "Beute" listitem "3 × Speer"
click button ="Speichern"
see in list "Beute" link ="Speer"
settle
reload
see in list "Beute" link ="Speer"
shot loot-npc
graphql { node(id: "<tallow>") { ... on Article { npc { loot { entryId text count } } } } }
answer "\"entryId\": \"dnd-2024:weapon:spear\""
answer "\"count\": 3"
```

- **Back to English.**

```steps gm
graphql mutation { updateMyPreferences(input: { locale: "en" }) { errors { ... on Error { message } } } }
```

## Gotchas

- Handing linked loot out in a fight is not driven here.
