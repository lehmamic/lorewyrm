# Prepare a session

A game master collects tasks and expected scenes for a session. Players see none of it. A deleted session comes back with `Undo`.

## Sub-features

- `prep-tasks` adds tasks and ticks them off.
- `prep-scenes` chooses the first scene and orders the expected ones.
- `prep-start-scene` starts the running session with that scene.
- `prep-hidden` keeps the preparation from players.
- `session-delete-undo` deletes and restores a session.

## How to get to it (user POV)

- Page of the session, regions `Preparation` and `Scenes`, there also the switch `Hide played`.
- `New session`: the form has the same scenes and tasks, `Create` also takes a task that is typed but not added.
- MCP: `change_session_prep_tasks`, `change_session_scenes`.

## Driving it with verify.ts

Preconditions: `run-session` and `invite-players` have passed on this launch. The scenes come from the seed.

- **Prepare it.** Everything survives a reload, is stored, and the session starts with the chosen scene.

```steps gm
signin
click link /^The Dimming Lamps/
see h1 "The Dimming Lamps"
click in navigation "Campaign modes" link "Sessions"
see h1 "Sessions"
click link "Without a date"
fill in form "New session" textbox /^Title/ "Prep night"
click in form "New session" button "Create"
see h2 "Prep night"
see button "Status: Draft"
fill textbox "New task" "Print the maps"
click button "Add task"
see checkbox "Print the maps"
fill textbox "New task" "Pick music"
click button "Add task"
see checkbox "Pick music"
click checkbox "Print the maps"
click in region "Scenes" button ="Start scene"
click option "Fog on the pier"
see link "Open Fog on the pier"
click in region "Scenes" button "Add an expected scene"
click option "The cellar door"
see button "Remove The cellar door"
click in region "Scenes" button "Add an expected scene"
click option "The harbour watch"
click button "Move The harbour watch up"
settle
reload
see checkbox "Pick music"
text button ="Start scene" "Fog on the pier"
text list "Expected scenes" /The harbour watch.*The cellar door/
shot prepared
graphql { mySessions { title plan { startScene { name } prepTasks { text isDone } } } }
answer /"Print the maps",\s+"isDone": true/
answer /"Pick music",\s+"isDone": false/
click link "Run session"
see h2 "Fog on the pier"
```

- **Players** see the session, but no preparation, neither in the app nor over the API.

```steps player
signin
click link /^The Dimming Lamps/
see h1 "The Dimming Lamps"
click in navigation "Campaign modes" link "Sessions"
click in list "Upcoming" link /Prep night/
see h2 "Prep night"
gone region "Preparation"
gone region "Scenes"
gone link "Run session"
shot player-view
graphql { mySessions { title plan { prepTasks { text } } } }
answer /"Prep night",\s+"plan": null/
lacks "Print the maps"
graphql { mySessions { title run { fights { lootMarks { text rolls } } } } }
answer /"Session 1",\s+"run": null/
mcp list_campaigns
keep campaign "The Dimming Lamps" id
mcp list_sessions {"campaignId":"<campaign>"}
keep session "Prep night" id
refused "Not allowed" mcp change_session_prep_tasks {"sessionId":"<session>","tasks":[]}
```

- **Delete it and take that back.**

```steps gm
click link "Back to the session"
see h2 "Prep night"
click button "Delete Prep night"
gone link /Prep night/
graphql { mySessions { title } }
lacks "Prep night"
click button ="Undo"
see h2 "Prep night"
reload
see h2 "Prep night"
see checkbox "Print the maps"
shot restored
```

## Gotchas

- Tasks and scenes are saved in the background: `settle` before `reload`.
- `Undo` is there for 10 seconds. After two deletions there are two of them, a `reload` removes both.
- `checked` and `unchecked` read whether a box is ticked, `isDone` in the API says what is stored.
- The guest world of a session is not driven.
