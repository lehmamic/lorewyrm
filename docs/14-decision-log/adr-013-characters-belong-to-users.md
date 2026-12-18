# ADR-013: Characters belong to users

## Context

A character was bound to one campaign for life: campaign and owner were fixed, and the only statuses were draft and
ready. Players keep characters across campaigns, characters die or retire, and game masters prepare characters for
players who have not joined yet. A character needs a rule system to exist, but not a campaign.

## Decision

We will let a character belong to a user and a rule system. A campaign is an assignment.

- **One campaign at a time.** `Character` holds its `CampaignAssignment`s; the open one is the current campaign, the
  closed ones are its history. Assigning moves the character. Assigning it to the campaign it left last within five
  minutes reopens that entry, so undoing a removal leaves no trace; a later return is a new entry. Dead and retired
  characters must be set to active first; only reopening works in every status.
- **Access.** The owner always sees and changes the character, also when the campaign is deleted or they left it. So do
  the game masters of the current, live campaign. For everybody else it does not exist.
- **No owner means it belongs to the campaign.** Only the game masters see such a character, and it cannot be taken out
  of the campaign, because nobody could reach it afterwards.
- **A game master cannot take a player's own character.** The owner changes only in the campaign in which a game master
  created the character. There it can also be taken back, which corrects a mistake. Once the player has assigned it to another
  campaign, it is their own for good, also when it returns; otherwise a new owner would see where it played.
- **Transfer is a copy.** The copy is active, has its own id, its own play values and remembers its origin. The original stays as it is.
- **The names of campaigns are read live.** The owner sees the whole history, a game master only the campaigns they are a
  member of. A campaign that no longer exists has no name.
- **Rule plugin version.** In a live campaign of the same system the major of the campaign counts, otherwise the latest
  installed major of the system. The character stores no major.
- **A character of an NPC** belongs to its article and stays in its campaign. It has no owner, is in no list and cannot be
  assigned, given away or copied ([ADR-022](adr-022-play-values-and-stored-calculation.md)).

## Status

Accepted

## Consequences

- No migration. A document without the new fields is read as one open assignment to its campaign, and its status follows
  from whether it has a finished state.
- The API grows additively. `Character.campaignId` and the status `READY` are deprecated; `campaignId` fails for a
  character without a campaign, which old clients never reach.
- A character built with the latest major can join a campaign on an older one. Only one major exists today; a second one
  needs a check or a conversion.
- When a game master takes a player's character out of the campaign, only the player can assign it again. The app
  offers the game master no undo there.
- `CharacterCampaign` exposes `campaignId` instead of `id`. Its name depends on the viewer and it is not the `Campaign`,
  so clients must not merge the two in their store.
