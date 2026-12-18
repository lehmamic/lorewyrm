# ADR-016: Sessions and notifications

## Context

Game masters plan sessions along the rhythm of a campaign and let the players vote on dates. Several players vote at the
same time, the preparation must stay secret, and everybody should learn about a poll or a fixed date inside the app.

## Decision

We will keep a session as its own aggregate and write notifications per recipient.

- **Own aggregate.** `Session` refers to its campaign by id. Polls change often and by many people; inside the campaign
  document every vote would collide with the edits of the game master.
- **The poll belongs to the session.** Proposals stay after the poll has ended, so it can be reopened with all votes.
  Players vote yes, maybe or no and may propose dates. The game master decides and does not vote.
- **Changes retry.** Session commands reload and reapply up to three times on a concurrent change, so a vote never
  blocks the game master. A game master command is refused only when the part it changes (title, status and date,
  scenes, prep tasks or guest world) was changed in the meantime, because then two people may have decided differently.
- **Local dates.** A session has a local date and time without a zone, like the rhythm. A group meets at one place or
  agrees on one local time.
- **Preparation is secret.** Start scene, expected scenes, prep tasks and the guest world are one `GameMasterSecret`. The
  guest world is part of it because it can be a spoiler.
- **One notification document per recipient.** Groups are small, and read state and deletion stay simple. The document
  holds kind and references, no text, and expires after 90 days.
- **Best effort.** There is no unit of work across collections yet. The session is saved first; when writing the
  notifications fails, that is logged and the command still succeeds.
- **Polling, no subscriptions.** The bell refreshes every 60 seconds while the tab is visible and when it opens.

## Status

Accepted

## Consequences

- The API grows additively and no data is migrated.
- A notification can be missing after a failure, and it can arrive up to a minute late.
- Members in different time zones read the same local time.
- Opening a poll, proposing a date and fixing a date are the only kinds. Email and push need a delivery channel and
  reuse the same documents.
- Undoing a cancelled poll within the undo window of ten minutes sends no second notification. Every other reopening
  sends one, and so does undoing a removed date, because the date is set again.
