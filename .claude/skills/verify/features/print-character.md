# Print a character

A player gets a printable character sheet and spell cards, in English or German, on A4 or Letter.

## Sub-features

- `print-sheet` shows the sheet page by page.
- `print-language` switches the language of the print only.
- `print-paper-size` switches the paper of this print only. It starts with the setting of the person.
- `print-spells` shows the spell cards.
- `print-private` keeps the print view from everybody who may not read the character. Only its player and the game masters have the menu and the
  commands, but another member of the campaign can open the address for a character that the party sees, see `read-the-party.md`.
- Cards are printed in the order in which the rule system lists the entries.

## How to get to it (user POV)

- `Actions for <name>`, then `Print character sheet` or `Print spell cards`, on the card and on the page of the character.
- The same two commands in the command bar on the page of the character.
- The switches for the language and for `A4` or `Letter` in the toolbar of the print view.

## Driving it with verify.ts

Preconditions: `create-character` has passed on this launch.

- **Print the sheet.** Language and paper are in the address and survive a reload, and the setting of the person stays
  as it was. The sheet has two pages on both papers. A fighter has no spells.

```steps player
signin
click in navigation "Areas" link "My characters"
click link ="Bruna Wick"
see h1 "Bruna Wick"
settle
click button "Actions for Bruna Wick"
click menuitem "Print character sheet"
see h1 "Print view"
text region "Page 1" "Bruna Wick"
text region "Page 1" "Fighter"
see first text "Saving throw"
see button ="Print"
checked radio "A4"
paper 2 A4
shot print-en
click radio "Letter"
url "paper=letter"
reload
checked radio "Letter"
paper 2 Letter
shot print-en-letter
click radio "Deutsch"
see first text "Rettungswurf"
url "lang=de"
reload
see first text "Rettungswurf"
checked radio "Letter"
paper 2 Letter
shot print-de-letter
click radio "A4"
checked radio "A4"
paper 2 A4
shot print-de
graphql { myPreferences { paperFormat } }
answer /"paperFormat":\s*null/
click link "Back"
see h1 "Bruna Wick"
settle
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
- Nothing is stored by printing: the switches change this print only. `change-settings` sets the paper for good.
- A fighter has no spell cards. `create-spellcaster` prints those of a cleric.
- A draft cannot be printed.
