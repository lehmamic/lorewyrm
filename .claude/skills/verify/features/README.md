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
- **Web and Studio are the same map.** A journey runs in the web app, and with `--on studio` in the Studio. A block marked
  `steps <person> on web` or `on studio` always runs there, such as a link in a mail or the agent panel.
- A block mixes clicks with `graphql`, `mcp`, `agent` and `http`. A block with calls only opens no window.
- A journey changes data and runs once per launch, on one of the two. All pass on one launch in the order below.
- Each person has a window of their own. Journeys for different people can run at the same time.
- When a journey fails because the app changed on purpose, change the map in the same commit. Never remove a check to make it pass.

## Reporting

- Name the feature, whether you drove the web app, the Studio, MCP or the API, the sub-features and the entry points you drove, with the folder of the evidence.
- Name the entry points you did not drive. A journey takes one way in; the others are listed and stay unproven.
- When something cannot be reached, report the step and the precondition that is missing.

## Format of a file

An H1, a paragraph about what the user gets, then exactly four sections: `Sub-features`, `How to get to it (user POV)`,
`Driving it with verify.ts` and `Gotchas`. No implementation details.

## Features

Run them in this order when you run them all. "Needs" names the journeys that must have passed on the same launch.

| | Feature | What it covers | Needs |
|---|---|---|---|
| 1 | [Create a character](create-character.md) | D&D from class to sheet, calculated values | |
| 2 | [Play a character and level up](play-character.md) | damage, conditions, items, rest, level 2, status | 1 |
| 3 | [Print a character](print-character.md) | sheet and spell cards, two languages | 1 |
| 4 | [Create a spellcaster](create-spellcaster.md) | cleric without a book, spells, prints, level 2 | |
| 5 | [Run a session with a fight](run-session.md) | session, scenes, encounter, initiative, damage, end, log | |
| 6 | [Create a world and a campaign](create-campaign.md) | wizard, dashboard | |
| 7 | [Invite players](invite-players.md) | mail, acceptance, reduced rights, withdrawal | |
| 8 | [Bring a character into a campaign](share-character.md) | assign, hand over, delete, leave | 1, 7 |
| 9 | [Write and publish articles](write-articles.md) | edit, drafts, publish | 7 |
| 10 | [Describe people of the game master](manage-npcs.md) | NPC, stat block, links, secrets | 7, 9 |
| 11 | [Plan plots and scenes](plan-scenes.md) | plot, scene graph, transitions | 7, 9 |
| 12 | [Make own stat blocks](own-stat-blocks.md) | copy, edit, print, delete | 7 |
| 13 | [Find a date for a session](schedule-session.md) | date poll, votes, bell | 5, 7 |
| 14 | [Prepare a session](prepare-session.md) | tasks, scenes, delete | 5, 7 |
| 15 | [Write a session log](write-session-log.md) | log, secret part, diary | 5, 7 |
| 16 | [Look something up in the compendium](browse-compendium.md) | search, filter, roll, print cards | |
| 17 | [Assign, unlock and read a book](unlock-books.md) | licenses, reader, revoke | 7 |
| 18 | [Change and delete a campaign](campaign-settings.md) | basics, party, rhythm, cover | |
| 19 | [Change and remove members](manage-members.md) | decline, roles, remove | |
| 20 | [Run a world with others](manage-world.md) | settings, wiki, readers, new owner | |
| 21 | [Find and do things with the command bar](find-with-command-bar.md) | find, run, copy link | |
| 22 | [Use tools beside the page](use-tools-beside-the-page.md) | panel, refresh, phone | |
| 23 | [Lose the connection](lose-the-connection.md) | offline notice, old data, newest data once back | |
| 24 | [Change the settings of a person](change-settings.md) | theme, language, units, sign out | |
| 25 | [Work with an agent](work-with-an-agent.md) | MCP, the panel of the Studio, sessions, steering the app | |
| 26 | [Update the Studio](update-the-studio.md) | check, download, notice, no restart while an agent works | |
| 27 | [Install a rule system](install-rule-system.md) | upload, rights, chosen in the wizard, rename of an entry, trial migration | after 1 to 26 |
| 28 | [Choose with explanations, locks and what is already there](choose-with-reasons.md) | locks with reasons, confirmation, own things, groups, level up, change, two languages | after 1 to 27 |
| 29 | [Retire a content pack](retire-content-pack.md) | preview, retire, undo, restore, upload again, rights | 27 |
| 30 | [Open every page](open-every-page.md) | every route in every width, print views on paper | 1 |
| 31 | [Order the books of a campaign](order-books.md) | newest book, own order, contradictions, recalculated sheet | 1, 7, last |

All of them run in the web app and with `--on studio`, `update-the-studio` drives the Studio in both. Each checks what is stored over GraphQL or
MCP, except where nothing is stored, and what another person may not see, where rights matter.

Not mapped, and why:

- Menus and notifications of the system: no step reaches them.
- The other rule systems: D&D is the only one with a plugin of its own. `install-rule-system` proves that another one can be added.
- Many MCP tools: the journeys call only some of them. After a change in one, search for its name in this folder. When no journey calls it, drive it
  with `mcp` and prove a refusal with `refused`.
- Parts of a mapped feature that a journey leaves out are listed under `Gotchas` of its file as "not driven".
- What a migration run changes, and the confirmation of a new major: they need a second version of a plugin with a hook `migrate`, and no
  journey installs one yet. `install-rule-system` only tries it in a dry run. It does drive `/admin/migrations` with a run for replaced ids,
  and `open-every-page` opens the pages of the runs.
