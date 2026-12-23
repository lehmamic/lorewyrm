# Print a character

A player gets a printable character sheet and spell cards, in English or German.

## Sub-features

- `print-sheet` shows the sheet page by page.
- `print-language` switches the language of the print only.
- `print-spells` shows the spell cards.
- `print-private` keeps the print view from other people.

## How to get to it (user POV)

- `Actions for <name>`, then `Print character sheet` or `Print spell cards`, on the card and on the page of the character.
- The same two commands in the command bar on the page of the character.

## Driving it with verify.ts

Preconditions: `create-character` has passed on this launch.

- **Print the sheet.** The language is in the address and survives a reload. A fighter has no spells.

```steps player
signin
click in navigation "Areas" link "My characters"
click link ="Bruna Wick"
see h1 "Bruna Wick"
click button "Actions for Bruna Wick"
click menuitem "Print character sheet"
see h1 "Print view"
text region "Page 1" "Bruna Wick"
text region "Page 1" "Fighter"
see first text "Saving throw"
see button ="Print"
shot print-en
click radio "Deutsch"
see first text "Rettungswurf"
url "lang=de"
reload
see first text "Rettungswurf"
shot print-de
click link "Back"
see h1 "Bruna Wick"
click button "Actions for Bruna Wick"
click menuitem "Print spell cards"
see text "This character has no spells"
graphql { myCharacters { id name } }
keep bruna myCharacters "Bruna Wick" id
```

- **Not visible to others.**

```steps admin
signin
goto /characters/<bruna>/print
see h1 "Not found"
```

## Gotchas

- Never click `Print`: it opens the dialog of the system.
- Nothing is stored. The GraphQL call only fetches the id.
- Real spell cards need a caster. `smoke/srd-character-flow.ts` builds a cleric.
- A draft cannot be printed.
