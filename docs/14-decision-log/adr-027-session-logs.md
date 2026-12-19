# ADR-027: Session logs

## Context

Several people write about the same session: the game master what really happened, with secrets, and players a diary, a
summary or notes. Each person decides about their own text, and nobody may learn by accident what is hidden from them.

## Decision

- **A log entry is its own aggregate.** `SessionLog` lives in the collection `sessionLogs`, one document per entry. Many
  authors would collide in `sessions` (as in [ADR-016](adr-016-sessions-and-notifications.md)), and an older server
  would drop the field there (as in [ADR-023](adr-023-running-a-session.md)). An author can write several entries.
- **Only the author changes an entry.** This holds between game masters too. Others get `FORBIDDEN` for an entry they can
  read and `NOT_FOUND` for one they cannot.
- **A player entry is private until its author releases it.** This includes the game master. Entries a viewer may not read
  are left out of the answer without a count.
- **Players read the game master log once the session is `Played`.** This follows from the status and is not stored, so
  "Not played yet" hides the log again. Game masters always read each other's logs.
- **The secret part has its own release.** It is a `GameMasterSecret`. Until the release, players get `null` for the secret
  and for `isSecretReleased`, and a log with nothing but a secret part is left out for them completely.
- **The kind follows the role.** Game masters write `GameMaster`, players `Diary`, `Summary` and `Notes`. The kind never
  moves between the two groups, so both visibility rules stay unambiguous after a change of role. A former game master
  reads the open text of their log but no longer changes it.
- **The draft is made in the client and not stored.** The names of the played scenes go into the open text, all notes into
  the secret part, because they may hold spoilers. A stored draft of a played session would be visible at once.

## Status

Accepted

## Consequences

- Marking a session as played publishes the open text. The editor says who reads which part and when.
- Notes that are longer than the secret part allows are not cut. Saving shows the error and the text stays in the editor.
- When a deleted session expires, its entries stay in the database, unreachable, like all other data below a session.
- A change of only the secret part also changes `updatedAt` of the entry, which would hint at a hidden part. So players
  always get `null` for `updatedAt` of a game master log, also without a secret part.
- Comments of the game master on player entries and marking one as canonical are still open.
