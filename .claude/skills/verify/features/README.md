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
  `steps <person> on web` or `on studio` always runs there, such as a link in a mail or the agent of the Studio.
- A block mixes clicks with `graphql`, `mcp`, `agent` and `http`. A block with calls only opens no window.
- A journey changes data and runs once per launch, on one of the two. Unless "Needs" says otherwise, all pass on one launch in the order below.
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
| 3 | [Print a character](print-character.md) | sheet and spell cards, two languages, A4 and Letter | 1 |
| 4 | [Create a spellcaster](create-spellcaster.md) | cleric without a book, spells, prints, level 2 | |
| 5 | [Run a session with a fight](run-session.md) | session, scenes, live notes, encounter, NPCs and characters beside the page, who is there, who takes part, initiative, latecomers, damage, conditions, loot, end, log | |
| 6 | [Create a world and a campaign](create-campaign.md) | wizard, dashboard | |
| 7 | [Invite players](invite-players.md) | mail, acceptance, reduced rights, withdrawal | |
| 8 | [Bring a character into a campaign](share-character.md) | assign, hand over, delete, leave | 1, 7 |
| 9 | [Give a character a name, an avatar and a cover](character-pictures.md) | rename, upload, crop, lists, members, fight, copy, remove, rights | 1, 7 |
| 10 | [Write and publish articles](write-articles.md) | edit, drafts, publish | 7 |
| 11 | [Describe people of the game master](manage-npcs.md) | NPC, stat block and its choices, character sheet, links, plots and scenes, secrets | 7, 10 |
| 12 | [Plan plots and scenes](plan-scenes.md) | plot, scene graph, transitions, NPCs | 7, 10 |
| 13 | [Make own stat blocks](own-stat-blocks.md) | copy, edit, print, delete | 7 |
| 14 | [Find a date for a session](schedule-session.md) | date poll, votes, bell, mails, calendar file, deleting notifications, calendar | 5, 7 |
| 15 | [Prepare a session](prepare-session.md) | tasks, scenes, delete | 5, 7 |
| 16 | [Write a session log](write-session-log.md) | log, secret part, diary, new logs on the start page | 5, 7 |
| 17 | [Look something up in the compendium](browse-compendium.md) | search, filter, roll, print cards | |
| 18 | [Assign, unlock and read a book](unlock-books.md) | licenses, reader, revoke | 7 |
| 19 | [Change and delete a campaign](campaign-settings.md) | basics, party, rhythm, cover | |
| 20 | [Change and remove members](manage-members.md) | decline, roles, remove | |
| 21 | [Run a world with others](manage-world.md) | settings, wiki, readers, new owner | |
| 22 | [Find and do things with the command bar](find-with-command-bar.md) | find, run, copy link | |
| 23 | [Use tools beside the page](use-tools-beside-the-page.md) | panel, refresh, phone | |
| 24 | [Lose the connection](lose-the-connection.md) | offline notice, old data, newest data once back, start offline | |
| 25 | [Change the settings of a person](change-settings.md) | theme, language, units, paper size, mails, install, sign out | |
| 26 | [Work with an agent](work-with-an-agent.md) | MCP, characters built by an agent, the tool in the Studio, sessions, steering the app | |
| 27 | [Update the Studio](update-the-studio.md) | check, download, notice, no restart while an agent works | |
| 28 | [Install a rule system](install-rule-system.md) | upload, rights, chosen in the wizard, rename of an entry, trial migration, former version kept for the Studio | after 1 to 27 |
| 29 | [Choose with explanations, locks and what is already there](choose-with-reasons.md) | locks with reasons, confirmation, own things, groups, level up, change, two languages | after 1 to 28 |
| 30 | [Play from the header of the character sheet](use-sheet-header.md) | head of the plugin, damage, what stands at 0, rests, conditions, value cards, second layout, phone, German | after 1 to 27 |
| 31 | [Set rule options and give a character more](rule-options-and-additions.md) | options per campaign, locks, also of entries of a content pack, kept choices, additions, rights, two languages | after 1 to 30 |
| 32 | [See the theme of a rule system only in its displays](plugin-displays.md) | sheet, workflow, stat block, entry, print, dark and light | |
| 33 | [Retire a content pack](retire-content-pack.md) | preview, retire, undo, restore, upload again, rights | 28 |
| 34 | [Open every page](open-every-page.md) | every route in every width, print views on paper | 1 |
| 35 | [Order the books of a campaign](order-books.md) | newest book, own order, contradictions, recalculated sheet | 1, 7, after 1 to 34 |
| 36 | [Use actions and change choices at a rest](actions-and-choices.md) | action list, features, pencil, filters, uses, rests, partial returns, change dialog, print, side panel, phone | after 1 to 35, or alone |
| 37 | [Read why a rule plugin could not finish](rule-plugin-aborts.md) | abort at finishing and at a change, draft kept, refusal, offline, German, agent | after 1 to 36, or alone |
| 38 | [Read the senses and the training of a character](senses-and-proficiencies.md) | rows with units, rules of values, groups, phone, German, read only | after 1 to 37, or alone |
| 39 | [Roll abilities, saving throws, skills and cards from the sheet](roll-from-the-sheet.md) | buttons and result, advantage, impossible, change by hand, keyboard, phone, German, retired | after 1 to 38, or alone |
| 40 | [Describe the person of a character on the sheet](describe-a-person.md) | groups, filter, dialog, text in place, draft, further names, undo, level up, reader, phone, German, print | after 1 to 39, or alone |
| 41 | [Carry items on the character sheet](carry-items.md) | table, copies, slot, shared row, adding, search and filter, undo, item states, widths, German, print | after 1 to 40, or alone |
| 42 | [Use the spells of a character](use-spells.md) | values, tables per level, rolls, marks, uses at the heading, rests, filter, pencil, phone, German, reader, retired | after 1 to 41, or alone |
| 43 | [Take notes on a character](take-notes.md) | groups, filter, stored notes, fill, undo, draft, command, dropped group, too long, reader, widths, German | after 1 to 42, or alone |
| 44 | [Follow the relationships of a compendium entry](follow-entry-relations.md) | names, links, all of them, column, filter, popover, print, phone, German, locked book | after 1 to 43, or alone |
| 45 | [Read the story so far](read-the-story.md) | ways in, order, filters, secrets, private diary, links, paging, print, phone, German | 16 |
| 46 | [Name the entry types of a rule system](name-entry-types.md) | tabs, list, entry, side bar, command bar, counts of content packs, phone, German | after 1 to 45, or alone |
| 47 | [Choose the values on their tiles](choose-values.md) | base and bonus on a tile, cap, suggestion, marks, missing origin, change choices, phone | after 1 to 46, or alone |
| 48 | [Clean up removed content](clean-up-compendium.md) | retired packs, removed layers and entries, counts per place, referencing objects, delete and undo, replacement, plugin versions, unused images, rights, phone, German | 28, 33, on a launch without 35: its second book also brings the coat that this one deletes |
| 49 | [Fill in a choice that a finished character never made](fill-a-gap.md) | notice on the sheet, final or not, phone, refused second change | after 1 to 48, or alone |
| 50 | [Shop with the starting money](shop-with-starting-money.md) | buy, keyboard, phone, too little money after another package, give back, finish, sheet | after 1 to 49, or alone |
| 51 | [Turn an NPC into a character of the group and back](convert-npc.md) | join, player, secrets, consent, withdraw, fight, no character, phone | after 1 to 50, or alone |
| 52 | [Look up the installed extensions](look-up-extensions.md) | list, filter, plugin and pack pages, links, missing plugin, old address, rights, phone, German | after 1 to 51, or alone |
| 53 | [Read the characters of the party](read-the-party.md) | list, read-only sheet, notes, drafts, refusals, dead, leaving, phone | after 1 to 52, or alone |
| 54 | [Link names in every language](link-across-languages.md) | foreign names in articles, session logs and stat blocks, German preview, common words, closed book, facts of a stat block | alone, on a fresh launch |
| 55 | [Link loot that is typed as text](link-loot.md) | amounts, German names, free text, unlink, encounter and NPC | alone, on a fresh launch |
| 56 | [Keep secrets on a character](keep-secrets.md) | write, private, share, bell, take back, delete and undo, filter, command, phone, German, leaving | after 1 to 53, or alone |
| 57 | [Gain levels in two callings and rest with both dice](level-two-trades.md) | second calling, own levels, switch, once only, rest with d8 and d10, undo, phone, German | after 1 to 56, or alone |
| 57 | [Read what a book does not have from the free rules](complete-from-the-srd.md) | text, picture, notice with license, omitted parts, search, MCP, dark, phone, German, without the book | after 1 to 56, or alone |
| 58 | [Craft items on the character sheet](craft-items.md) | ask, pay, days, helpers, finish, cancel, undo, terms of the game master, filter, phone, German, no crafting | after 1 to 57, or alone |
| 59 | [Swap one pick of a list after a rest](swap-one-of-a-list.md) | shared amount, own options, lock and free, pencil, undo, phone, German | after 1 to 58, or alone |
| 60 | [Roll on random tables](roll-tables.md) | entry, nested rolls, chosen row, locked entry, hand over, encounter, session, NPC, book | alone, on a fresh launch |
| 61 | [Run a holding with facilities and turns](run-a-holding.md) | no rules no holding, add with reasons, enlarge, turns, orders, yields, event, history, connect, overview of the game master, phone, German | after 1 to 59, or alone |
| 62 | [Start a character at a higher level](start-at-a-higher-level.md) | start level of campaign and person, starting money, level-ups in a row, back, continue later, D&D to level 3, phone, German | after 1 to 61, or alone |
| 63 | [Read the name of a use that a content pack brings](name-uses-of-a-pack.md) | sheet, action, rest, print, plugin name wins, MCP, German | after 1 to 59, 61 and 62, or alone |
| 64 | [Look up a short term of a list](link-short-terms.md) | terms in the facts of an entry of two layers, popover, notes of items, plain words, phone, German | after 1 to 63, or alone |
| 65 | [Run the session from a scene or a plot](run-from-a-scene.md) | new session, only session, choice, plot, no jump, back and reload, command bar, phone | after 1 to 64, or alone |
| 66 | [Put traps and siege weapons into an encounter](traps-and-siege-weapons.md) | picker, number, note, initiative, level range, fight, hit points, late join, agent, rights, phone, German | after 1 to 65, or alone |
| 67 | [Shop again with a finished character](shop-with-a-finished-character.md) | buy and give back over change choices, items changed on the sheet, another package, MCP | after 1 to 66, or alone |
| 68 | [Swap earlier choices at a level-up](swap-at-a-level-up.md) | cantrip, follow-up, taken back, one list, locked skill, agent, review, sheet, phone, German | after 1 to 67, or alone |
| 69 | [Pick an option several times](pick-an-option-twice.md) | further card, limit, own choices per pick, take one back, creation, level-up, review, sheet, agent, phone, German | after 1 to 68, or alone |
| 70 | [Take a feat again at a level-up](take-a-feat-again.md) | second and third time, earlier picks locked, another feat after all, swap at the same level, review, stored, agent, refusal, phone, German, dark | after 1 to 69, or alone |

All of them run in the web app and with `--on studio`, `update-the-studio` drives the Studio in both. Each checks what is stored over GraphQL or
MCP, except where nothing is stored, and what another person may not see, where rights matter.

`character-pictures` also covers, in the Studio and on macOS only, generating a picture: prompt, what stays out of it, preview, stop, failure,
accept, and the explanation when no agent can.

Not mapped, and why:

- Menus and notifications of the system: no step reaches them.
- The other rule systems: D&D is the only one with a plugin of its own. `install-rule-system` proves that another one can be added, and
  `use-sheet-header`,
  `traps-and-siege-weapons`, `actions-and-choices`, `rule-plugin-aborts`, `senses-and-proficiencies`, `describe-a-person`, `carry-items`, `use-spells`, `take-notes`, `keep-secrets`,
  `craft-items`, `follow-entry-relations`, `complete-from-the-srd`, `name-entry-types`, `name-uses-of-a-pack`, `pick-an-option-twice` and `choose-values` install invented ones with a header, a list
  of actions, a check that aborts, grouped training, details of a person, details of items, tables of spells, groups of notes, recipes to craft,
  relationships between entries, names of entry types, hazards, suggested values, levels per calling or options to pick again.
- Many MCP tools: the journeys call only some of them. After a change in one, search for its name in this folder. When no journey calls it, drive it
  with `mcp` and prove a refusal with `refused`.
- Parts of a mapped feature that a journey leaves out are listed under `Gotchas` of its file as "not driven".
- The confirmation of a new major: no journey installs one yet. `install-rule-system` drives `/admin/migrations` with a run for replaced ids and one
  for a new version, and `open-every-page` opens the pages of the runs.
