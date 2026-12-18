# ADR-023: Running a session

## Context

During a session the game master needs to know where the group came from, what happens now and where it can go, has to run
initiative, write things down and look things up, all without losing the place. The prototype drew the scenes as a graph.
A graph shows everything that could happen, but at the table only the next step matters.

## Decision

- **Three columns, no graph.** Where from, Now, Where to. Every transition is a button with its condition. Any other
  scene can be reached, because groups do not follow plans. The graph stays in the plan mode.
- **The run belongs to the session.** `Session.Run` holds the path, the live notes and the fights. It is a
  `GameMasterSecret`, so players never get it.
- **The client sends a whole part, the server checks it.** Path, notes and fight are saved one by one and replaced as a
  whole, so step back, take out and undo need no commands of their own. Each step and fighter keeps its id. A save that
  meets a vote of a player reloads and retries, because votes do not touch the run.
- **The path is what happened.** A step is a scene or a note. A deleted scene stays on the path with its last name. The
  planned start scene is the first step as soon as something else follows; until then nothing is stored.
- **The scene text stays Markdown.** A quote at the start is read aloud, the headings "Clues"/"Hinweise" and
  "NPCs"/"NSC" get their own blocks, everything else is the sequence. A text without these shows in full as sequence.
- **A fight is a copy of the encounter.** Starting it expands the quantities and reads hit points and initiative bonus
  from the stat blocks. Later changes of the encounter do not touch it; "Add new combatants" takes over what is new and
  keeps all values.
- **Groups after PHB 2024.** Equal monsters on the same side share one initiative and act together, an NPC and a
  character always stand alone. The domain guards this with a group key on each fighter.
- **The rule system names the values, the client rolls.** `PluginPack.initiative` (API 1.8) holds the dice, the value that
  is the bonus and the resource that is the hit points. Without it the tracker works by hand.
- **Characters keep their state on the sheet.** Hit points and conditions of a character are changed through its play
  values ([ADR-022](adr-022-play-values-and-stored-calculation.md)). The fight holds only its initiative and whether it is out.
  Damage and healing load the current hit points first, so a change a player made meanwhile on the sheet stays.
- **Looking things up stays in the mode.** Links and hits of the command bar open the side panel while a session runs. Tab
  and encounter are search parameters, so the pathname and with it the panel and unsaved input stay.

## Status

Accepted

## Consequences

- Two open tabs of the same game master overwrite each other; the last save wins, as with the preparation.
- Every hit point sends the whole fight. The app shows a change at once and saves in one queue, which
  lives above the tabs, so a change survives a switch of the tab or the encounter.
- A dead monster group is skipped, a character with 0 hit points still gets a turn for its death saving throw.
- An older server that saves a session drops `Run`, because it replaces the whole document (as in ADR-022). Do not run a
  session during a rolling deploy.
- Nothing is synchronized with the players. Showing them the initiative is a later step.
