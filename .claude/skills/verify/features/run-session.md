# Run a session with a fight

A game master plans a session and an encounter, then runs the session: initiative, rounds and damage are kept, also after a reload.

## Sub-features

- `session-create` plans a session on the next date of the rhythm.
- `encounter-build` adds opponents and links the encounter to the session.
- `fight-run` rolls initiative, starts rounds and records damage.
- `fight-persist` restores the running fight after a reload.
- `fight-end` marks the encounter as played.

## How to get to it (user POV)

- Campaign, `Sessions`, then `New session`, `Without a date` or a date under "Next free dates".
- Campaign, `Plan`, then `Encounters` in the navigation `Planning`.
- Dashboard: `Upcoming sessions`. Overview: `Sessions`, or `Open sessions` under "Next steps".
- Page of the session: `New encounter` and `Add an existing encounter`. A running session: tab `Initiative`.
- Command bar: `New session`, `Run session`, `Open session`, `Next turn`.
- `Run session` on the page of the session. An encounter linked to it offers `Run initiative`.

## Driving it with verify.ts

Preconditions: a fresh launch. The campaign has no session and no encounter. The seed contains the own stat block `Wax Guard` with 13 hit points.

- **Plan the session.**

```steps gm
signin
click link /^The Dimming Lamps/
see h1 "The Dimming Lamps"
click in navigation "Campaign modes" link "Sessions"
click button "New session"
see h2 "Session 1"
see button /^Status: Scheduled/
```

- **Build the encounter.** Two guards, linked to the session.

```steps gm
click in navigation "Campaign modes" link "Plan"
click in navigation "Planning" link "Encounters"
click button "New encounter"
see h2 "Encounter 1"
click button "Add opponents and allies"
click option "Wax Guard"
click in listitem "Wax Guard" button "One more"
value spinbutton "Number of Wax Guard" "2"
click button ="Session"
click option "Session 1"
see link "Open Session 1"
shot encounter
```

- **Start the fight.**

```steps gm
click link "Open Session 1"
see h2 "Session 1"
click link "Run session"
see h2 "No scene yet"
click button "Run initiative: Encounter 1"
click button "Start the fight"
click button "Roll initiative"
value spinbutton "Initiative of Wax Guard" /^-?\d+$/
click button "Start round 1"
see text /^Round 1/
```

- **Deal damage.** The first guard drops from 13 to 9, the second stays at 13.

```steps gm
fill spinbutton "Damage or healing for Wax Guard 1" "4"
click button "Damage Wax Guard 1"
text listitem "Wax Guard 1" /9\s*\/\s*13/
text listitem "Wax Guard 2" /13\s*\/\s*13/
click button "Next turn"
see text /^Round 2/
```

- **Proof.** The fight survives a reload.

```steps gm
reload
see text /^Round 2/
text listitem "Wax Guard 1" /9\s*\/\s*13/
shot fight
```

- **End the fight.** The encounter counts as played.

```steps gm
click button "End fight"
click in navigation "Campaign modes" link "Plan"
click in navigation "Planning" link "Encounters"
see h1 "Encounters"
text in list "Encounters" link /Encounter 1/ "Played"
shot played
```

- **Stored.** The encounter has the time it was played.

```steps gm
graphql { myCampaigns { encounters { title playedAt } } }
answer /"Encounter 1",\s+"playedAt": "\d{4}-/
```

## Gotchas

- Not driven: the tab of the scene (next scene, path, live notes), healing, conditions and reopening a fight. `smoke/flow.ts` has handles for the scene.
- The difficulty says `Not rated` because no finished character belongs to the campaign. That is no error.
- All fighters of one group share an initiative, so with one group every `Next turn` starts a new round.
- Initiative is random. Assert that there is a number, never which one.
- The tracker shows a change at once and stores the changes one after the other. A reload within that moment loses the last one, so `reload`
  waits for the requests first.
