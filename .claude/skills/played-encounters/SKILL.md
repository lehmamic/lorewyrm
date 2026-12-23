---
name: played-encounters
description: Formal check (TLA+) of the "Played" mark of an encounter against overlapping requests. Use before and after a change to ending, reopening or starting a fight, to PlayedEncounters, SessionEditor, Encounter.PlayedAt or the version check of the session and encounter repositories, when two game masters see a wrong "Played", or when a new command writes a session and an encounter.
---

# Played encounters: does the mark follow the fight?

A fight lives in the session document, the mark `Encounter.PlayedAt` in the encounter document. `EndSessionFight` and
`ReopenSessionFight` save the session first and the encounter second, without a transaction. This skill checks every order
in which the database calls of several requests can interleave, in a small model of that code.

| Promise ([ADR-020](../../../docs/14-decision-log/adr-020-encounters.md)), once no request is being handled | Harm when it breaks |
|---|---|
| `NoMarkOfAReopenedFight`: an encounter is not marked as played by a fight that was reopened | The filter that hides played encounters hides one whose fight is still running |
| `EndedFightIsMarked`: an encounter whose fight has ended in a live session is marked as played | A played encounter is offered again as open |

## Run it

From the root of the repository, with Node 24 and either Java 11 or later or a running Docker:

```sh
node .claude/skills/played-encounters/scripts/check.ts                    # the model, under a minute
node .claude/skills/played-encounters/scripts/check.ts --broken-variants  # proves that the promises can fail
```

The first run downloads TLC 1.7.4 (checksum pinned) to `~/.cache/lorewyrm-tlc` and, without Java, a pinned Java image.

| Exit | Meaning |
|---|---|
| 0 | Every configuration gives the expected result and the covered code is unchanged. The known findings below are still there |
| 1 | A result differs from the expected one, or a run did not finish. Read "When a result changes" |
| 2 | The results are as expected, but the code moved since the sync commit. The model may describe old code |

## What is expected today

| Configuration | Scope | Result |
|---|---|---|
| `one-at-a-time` | 5 commands one after the other in 2 sessions, 2 saves by other commands in between | both promises hold |
| `ends-overlap` | 3 overlapping commands that start and end fights in 2 sessions, 2 other saves | `EndedFightIsMarked` holds |
| `overlap-reopened` | 3 overlapping commands of all kinds, 1 other save | **finding 1** |
| `overlap-ended` | the same | **finding 2** |
| `second-write-fails` | 2 commands, the second save may fail | breaks; accepted limit, the switch "Played" corrects it |

**Finding 1: marked although the fight runs.** End saves the session and loads the unmarked encounter. Reopen saves the
session, finds no mark to take back and is done. End now saves the mark.

**Finding 2: not marked although the fight has ended.** Reopen has saved the session, loaded the marked encounter and found
no other ended fight. End ends the fight again, finds the encounter still marked and is done. Reopen now clears the mark.

Both were replayed with the real handlers on the sync commit. They need two windows or two game masters: the app offers
"Undo" only after the end of the fight was answered. The version check does not help, because the request that finds
nothing to do saves nothing.

## Does my change touch it?

Coverage. An action of the model is one database call of the code; what a request does in between only touches its memory.

| Code | In `model/PlayedEncounters.tla` |
|---|---|
| `src/DmTool.Application/Sessions/SessionEditor.cs` | `LoadSession`, `ReloadSession`, `SaveSession`, `MaxRetries` |
| `src/DmTool.Application/Sessions/SessionParts.cs` (`Fight`) | `expectedFight`, `expectedEnd` |
| `src/DmTool.Application/Sessions/Commands/StartSessionFight/StartSessionFightCommandHandler.cs` | kind `Start` |
| `src/DmTool.Application/Sessions/Commands/EndSessionFight/EndSessionFightCommandHandler.cs` | kind `End`, `endedAt` |
| `src/DmTool.Application/Sessions/Commands/ReopenSessionFight/ReopenSessionFightCommandHandler.cs` | kind `Reopen`, `endedAt` |
| `src/DmTool.Application/Encounters/PlayedEncounters.cs` | `LoadEncounter`, `ReadOtherFights`, `SaveEncounter`, `MaxRetries` |
| `src/DmTool.Domain/Sessions/Session.cs`, `src/DmTool.Domain/Sessions/SessionRun.cs`, `src/DmTool.Domain/Sessions/SessionFight.cs` | the `CASE` in `SaveSession` |
| `src/DmTool.Domain/Encounters/Encounter.cs` (`MarkPlayed`, `TakeBackPlayed`) | the `CASE` in `LoadEncounter` |
| `src/DmTool.Infrastructure/Persistence/Sessions/MongoSessionRepository.cs` | the version check in `SaveSession` |
| `src/DmTool.Infrastructure/Persistence/Encounters/MongoEncounterRepository.cs` | the version check in `SaveEncounter` |
| `src/DmTool.Application/Encounters/Commands/SetEncounterPlayed/SetEncounterPlayedCommandHandler.cs` | left out, see below |

Sync commit: `c17dc68b8a580da1be7ec705875a2dbe76fe4e5b`

The script lists covered files that changed since this commit, also uncommitted ones, and new callers that change a fight or
the mark. It does not read the code: **a changed handler is only checked after you have changed the model the same way.**

## After a change of the code

1. Run the script. For every listed file read its diff (`git diff <sync commit> -- <file>`).
2. The change does not alter a database call, its order, its condition or what is saved: the model still fits, go to 5.
3. Otherwise change the action named in the table, in the same way. One database call stays one action. A new command that
   writes a fight or the mark becomes a new kind; add its file to the table.
4. Run both commands. Never change a promise or drop a configuration to make it pass; a promise changes only with ADR-020.
   When a broken variant no longer fits the text of the model, adapt it in `brokenVariants` in `scripts/check.ts`.
5. Compare every row of the table with the code at your commit. Only then set the sync commit to a commit that contains the
   covered code as you compared it. A squash merge gives it a new hash, so take the one on `main` when the branch is merged.

## When a result changes

- **A promise that held is broken.** The script prints the shortest way there, one database call per line. Walk it through the
  code: if every step is possible there, it is a bug in the code. If a step is not, the model is wrong: correct that action.
  To be sure, replay it with the real handlers in `src/DmTool.Application.Tests/Sessions/SessionRunHandlerTests.cs`: wrap
  `InMemoryEncounterRepository` and run the second command inside `UpdateAsync` of the first.
- **A known finding is gone.** Good, if the code was fixed for it. Set its `expected` to `holds` in `scripts/check.ts`, and move
  it to the configurations that hold in this file.
- **Did not finish.** Tool or time limit, no statement about the code.

Read every result with the pstack skill `/statechart`: it shows a violation as its shortest path in plain words and, when the
check passes, draws how the system moves between states.
It needs Java on the machine. Without it, the steps that the script prints are the same shortest path.

## Not covered

- More commands, sessions or other saves than in the table; four conflicts in a row, after which a save gives up.
- The switch "Played" (`SetEncounterPlayed`): there the last action wins, so the promises do not apply after it.
- Deleting and restoring a session or an encounter. Deleting a session keeps the mark.
- Rounds and fighters: `ChangeSessionFight` counts as another save. In the code it can reject a waiting command, which then saves nothing.
- Two instants that are equal, a clock that goes backwards, reads from a MongoDB secondary, and what the app shows from its cache.
