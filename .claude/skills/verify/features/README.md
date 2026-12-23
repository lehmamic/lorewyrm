# Verification map of Lorewyrm

The maintained description of how a user reaches each feature and what proves that it works. Read this index, then the file of the feature.

## Baseline

- `verify.ts launch` has printed `Ready` and `verify.ts doctor` has no `FAIL`.
- The sample content is imported for `gm`: world `Thalmere`, campaign `The Dimming Lamps` (D&D 5.5e 2024, drafts only) and the own stat block
  `Wax Guard`. `player` and `admin` are members of nothing.
- The language is English and the window 1440 × 900.

## Conventions

- `verify.ts journey <file name>` runs every block marked `steps <person>` of a file from top to bottom. The map is what is executed, so
  a journey that passes is a map that is right.
- A journey changes data and runs once per launch. All five pass on one launch in the order below.
- `gm` and `player` have browsers of their own. Journeys for different people can run at the same time.
- When a journey fails because the app changed on purpose, change the map in the same commit. Never remove a check to make it pass.
- Commands under "Second view" are not part of the journey. Run them and read the answer.

## Reporting

- Name the feature, the sub-features and the entry points you drove, with the folder of the evidence.
- Name the entry points you did not drive. A journey takes one way in; the others are listed and stay unproven.
- When something cannot be reached, report the step and the precondition that is missing.

## Format of a file

An H1, a paragraph about what the user gets, then exactly four sections: `Sub-features`, `How to get to it (user POV)`,
`Driving it with verify.ts` and `Gotchas`. No implementation details.

## Features

1. [Create a character](create-character.md): the D&D flow from class to sheet, calculated values, open points.
2. [Run a session with a fight](run-session.md): session, encounter, initiative, damage, reload, end.
3. [Create a world and a campaign](create-campaign.md): wizard, dashboard, invisible to others.
4. [Invite players](invite-players.md): mail, acceptance, reduced rights, withdrawal.
5. [Write and publish articles](write-articles.md): edit, drafts hidden from players, publish. Needs 4.

Not mapped yet: compendium and book licenses (`/admin/books`, unlocking in the campaign settings), NPCs, own stat blocks, scene graph, session
logs, date polls and notifications, level up, migration runs (`/admin/migrations`) and the confirmation of a new major, print views, command bar, tool panel, preferences, MCP. The specs in `smoke/` contain handles for most
of them.
