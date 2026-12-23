# ADR-022: Play values and stored calculation of a character

## Context

A character has to be played from its sheet: hit points, spell slots, conditions, inventory and notes change all the
time, also while a level-up is open. And it has to stay playable when a book it was built with is no longer open. The
server then no longer hands out the rules of that book, so nothing can be calculated from them.

## Decision

We will store what happens in play apart from the choices, and keep the last calculated values with the character.

- **Play values.** `Character.Play` is JSON next to `State`, described by `CharacterPlay` in the plugin API: used
  resources (hit points as damage taken), tracked values, conditions, overrides, inventory and notes. A level-up draft is
  a copy of `State`, so hit points changed meanwhile survive its completion.
- **Merge patch.** `changeCharacterPlay` takes a JSON merge patch (RFC 7386). The server merges it onto the stored value
  and checks the result against the schema, so a player and a game master can change different things at the same time. After
  a conflict the patch is applied again to the newer character, at most three times.
- **Stored calculation.** `Character.Calculation` holds the derived stats and the described rolls per language, with
  the version of the plugin and of every content pack whose entries it used. The server writes it when a workflow is
  completed and when inventory or overrides change. While something is locked, only completing a workflow writes it,
  and that is possible only when the locked entries are merely granted by an open option. A character without one, or
  with one that is outdated, is calculated when an editor opens the sheet (`refreshCharacterCalculation`). A
  calculation is outdated when the version of the plugin or of one of these packs differs from the installed one, or
  when it does not name its packs yet.
- **Locked options.** `Character.lockedOptions` names what the character uses and cannot open now, with its books: chosen
  options (`isChosen`), carried items (`isItem`) and entries that came with an open option. A granted entry that no
  longer exists is ignored, because no book could bring it back. While
  the list is not empty, the sheet shows the stored calculation and does not call the plugin. Hit points, slots,
  conditions, rests, notes and quantities stay editable. Equipping, new compendium items and overrides do not, because
  nothing can be calculated again.
- **Level-up and changes of the choices.** A workflow of the kind `advance` does not start while a chosen option or a
  carried item is locked, and no workflow completes with one. The way out is always open: a `custom` workflow may start,
  so that the option can be replaced, and an item can be removed. A locked entry that was only granted blocks nothing,
  because it cannot be replaced. `CharacterOptions` holds this rule for all handlers.
- **Rests are data, not workflows.** The pack declares what a rest gives back (`Sheet.rests`), and the client turns it
  into a patch. So a rest works with locked options, and undo is the inverse patch.
- **NPCs.** The stat block of an NPC can be a character (`NpcStatblock.characterId`). It belongs to the article
  (`Character.npcArticleId`), has no owner, is in no character list and cannot be assigned or copied. It stays a game
  master secret.

## Status

Accepted

## Consequences

- The plugin API is 1.7. It adds `CharacterDraft.play`, active entries, inventory and recharge in the derived stats, the
  areas of a sheet, rests, `Workflow.when`, `StepOptions.gains` and the widgets of a playable sheet.
- The calculation holds numbers, entry ids and labels, but no rule text. The sheet shows only the name of a locked option.
- The app shows a change at once and saves in one queue. A refused change is taken back with a message.
- Adding an item of a lost book again is refused, so undoing its removal fails with a message. Every other item comes
  back, as long as it is equipped as in the stored calculation.
- A short rest gives back all uses of a resource or none. Partial recovery is corrected by hand.
- Dice for hit points are rolled in the browser, as with ability scores (ADR-019). The server checks only the range.
- An older server that saves a character drops both fields, because it replaces the whole document.
