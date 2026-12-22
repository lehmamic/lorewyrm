# ADR-020: Encounters and their difficulty

## Context

A game master puts an encounter together from compendium monsters, own stat blocks, unique opponents and NPCs, with loot
for each of them, and wants to know how hard it is for the characters who take part. D&D 2024 compares the XP of the
enemies with an XP budget per character and level. An encounter belongs to the preparation of a scene and of a session.

## Decision

- **An aggregate of its own.** `Encounter` is a document in `encounters`, not part of a session or a scene article. It
  can be prepared before either exists, and its changes never collide with theirs.
- **The encounter keeps the links.** It has at most one scene and one session. Both pages derive their list from the
  encounters. A link to something deleted is hidden, not removed, so it comes back with an undo.
- **The domain decides who counts, the rule system decides how much.** `Encounter` knows the participants, the opponents
  and the limits. The XP table and the levels Low, Moderate and High are rules of D&D 2024 and stay in its plugin
  (`difficulty`, see [ADR-005](adr-005-generic-rule-systems-as-plugins.md)). There is no multiplier for many enemies, as
  in the DMG 2024. An encounter above the High budget is shown as "Above High".
- **The party is followed until someone chooses.** Without a choice (`participantIds` is null) every active character of
  the campaign takes part, also one that joins later. The first choice fixes the list; "Whole party" clears it again.
- **A combatant is a row** with a stable id, a name, exactly one source, a side, a quantity and loot. An NPC is there
  once. Allies do not change the rating: the DMG 2024 has no rule for them.
- **The rating is never stored.** It depends on characters, stat blocks, locked books and the plugin version, so the
  server calculates it on every read, batched by a data loader.
- **No rating is an answer.** An encounter without participants, with a missing opponent or in a rule system without a
  rating returns the reason and the names it is about. One broken opponent must not fail the list.
- **Only new references are checked**, as in [ADR-017](adr-017-npcs-are-articles.md). A row whose book was locked or whose
  stat block was deleted stays and can still be edited.
- **Played is a time, set by the end of a fight or by hand.** `Encounter.PlayedAt` has one value and the last action wins.
  Ending a fight in a session saves the session first and then sets it to the end of the fight, unless the encounter is
  already marked. Reopening the fight takes back only the mark this fight has set: it moves to the latest ended fight of the
  encounter in another live session, or is cleared when there is none. A deleted encounter is skipped and never keeps a fight
  from ending. A session that is marked as played does not mark its encounters.
- **Encounters from before this field** are migrated at the start of the server from the ended fights of the live sessions. Only
  documents without the field are touched, so a mark removed by hand stays removed.

## Status

Accepted

## Consequences

- An encounter cannot be in two scenes or sessions at once. Attaching it elsewhere moves it, with an undo.
- A campaign with many encounters rates all of them when the list opens. The rating is requested only where it is shown;
  the command bar does not ask for it.
- The name of a combatant is the one it had when it was added. A renamed stat block keeps the old name in the row.
- Rounds, initiative and hit points are not part of the encounter. They belong to running a session
  ([ADR-023](adr-023-running-a-session.md)).
