# ADR-017: NPCs are articles

## Context

An NPC has a description, links to other articles, texts of its own, a stat block and loot. Players should read the NPCs
they have met, but never what the game master keeps for later. Until now every campaign article was hidden from players.

## Decision

- **No own aggregate.** An NPC is a campaign article of the category `Person` with a value object `NpcDetails`. Tree,
  references, search, import and undo work as for every article. People of a world wiki have no NPC details: stat blocks
  and loot depend on the rule system of a campaign, and a world has no game master.
- **A release of its own.** *Superseded by [ADR-035](adr-035-published-articles-are-what-players-see.md): the status
  `Published` replaces the release.* `Article.IsReleased` is separate from the status: "Canon" means settled, not visible. Only
  `SetArticleRelease` changes it, so neither a save nor the import can publish something. A save
  based on an older version of the article is refused, so it cannot undo a withdrawal either.
- **Secrets stay on the server.** Motivation, relationships, rumours, secret, stat block and loot are `GameMasterSecret<T>` and
  are `null` for players. References to articles a player may not open, an unreleased parent and the source key are left
  out, because names give secrets away too. Motivation, relationships and rumours are preparation of the game master and give away plots, so they
  are hidden like the secret. Appearance and background stay visible; the UI says so next to the status.
- **Loot is a compendium entry or a text.** Dice in a text (`2W6`, `2d6`) are recognised when it is shown. Rolls are not
  stored.
- **The rule system names the loot types** in the optional pack field `loot` (host API 1.5). Without it the search
  covers every type.
- **A character instead of a stat block.** The stat block is a compendium entry, an own stat block or a character that
  belongs to the article ([ADR-022](adr-022-play-values-and-stored-calculation.md)). Removing it from the article keeps the character, so undo works.
- **The role is free text on the article**, for people of a campaign and of a world. Faction and location are references. See
  [ADR-031](adr-031-fields-of-a-person.md).
- **Only a new choice is checked.** A stat block or an entry that was already there stays when its book is locked again
  or it was deleted, so the NPC can still be saved. The page shows a notice instead.
- **An area of its own.** Game masters looked for NPCs in the navigation and did not find them below the articles. The
  data model stays, but NPCs have their own list, page and route; texts, secrets, stat block and loot are in the sidebar,
  the description and the full stat block in the middle.
- **"Appears in" is computed.** A plot or scene counts when its text links the NPC or contains its name or an alias of at
  least four letters as a whole word, an encounter when the NPC takes part. Nothing has to be maintained by hand.

## Status

Accepted

## Consequences

- **Text in the visible fields is public after the release**, including the names in links. The import therefore puts
  open points and notes about the stat block into the secret.
- *Superseded by [ADR-035](adr-035-published-articles-are-what-players-see.md): every article can be published.* Only NPCs
  can be released. A faction or place that is a campaign article stays hidden from players, also as a
  reference of a released NPC.
- A change of the category keeps the details but hides them. After a change back they return. It no longer hides the
  article from players ([ADR-035](adr-035-published-articles-are-what-players-see.md)).
- "Appears in" can show a text that means another person with the same name, and misses one that uses only a first name or
  a short name. An alias or a link fixes the second case.
- An older server that saves an NPC drops the new fields, because it replaces the whole document.
