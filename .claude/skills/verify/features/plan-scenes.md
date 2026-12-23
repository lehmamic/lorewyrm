# Plan plots and scenes

A game master builds a plot from scenes, says what leads where and sees it as a graph. Players see none of this.

## Sub-features

- `plot-create` and `scene-create` create a plot with scenes.
- `scene-transition` says which scene comes next, and when.
- `graph-edit` changes and removes an arrow in the graph, with undo.
- `plan-hidden` keeps the plan from players, also for a published scene.

## How to get to it (user POV)

- `Plan` in `Campaign modes` opens `Plots & scenes`.
- Command bar: `Go to planning`.
- A scene in the graph, or a link under `Comes from` and `What happens next?`.
- `New article` with the category `Plot` or `Scene`.

## Driving it with verify.ts

Preconditions: `invite-players` and `write-articles` have passed on this launch.

- **Create a plot with two scenes.** The plot of the seed shows how the graph looks.

```steps gm
signin
click link /^The Dimming Lamps/
see h1 "The Dimming Lamps"
click in navigation "Campaign modes" link "Plan"
see h1 "Plan"
click in tree "Plan" text ="The missing wicks"
see h2 "The missing wicks"
see button "Fog on the pier leads to The cellar door: if they follow the wax"
click button ="The cellar door"
see h2 "The cellar door"
see in region "Comes from" link "Fog on the pier"
click button "New plot"
fill in dialog "New plot" textbox /^Name/ "The night ferry"
click in dialog "New plot" button "Create article"
see h2 "The night ferry"
click button ="New scene"
fill in dialog "New scene" textbox /^Name/ "The open sea"
click in dialog "New scene" button "Create article"
see h2 "The open sea"
click in tree "Plan" text ="The night ferry"
see h2 "The night ferry"
click button ="New scene"
fill in dialog "New scene" textbox /^Name/ "Boarding in fog"
click in dialog "New scene" button "Create article"
see h2 "Boarding in fog"
```

- **Connect them,** change the condition in the graph, remove the arrow and take that back.

```steps gm
click button ="Edit"
click button "Add next scene"
click button ="Next scene 1"
type "The open sea"
click option /^The open sea/
fill textbox "Condition for next scene 1" "if they cut the rope"
click button ="Save"
see in region "What happens next?" text "if they cut the rope"
click button ="Publish"
see button "Change status: Published"
click in tree "Plan" text ="The night ferry"
click button "Boarding in fog leads to The open sea"
fill in group "Edit transition" textbox "Condition" "if the rope breaks"
press "Enter"
see button "Boarding in fog leads to The open sea: if the rope breaks"
settle
reload
see button "Boarding in fog leads to The open sea: if the rope breaks"
shot scene-graph
click button "Boarding in fog leads to The open sea"
click button "Remove transition"
gone button "Boarding in fog leads to The open sea"
click button "Undo"
see button "Boarding in fog leads to The open sea: if the rope breaks"
settle
```

- **Stored.**

```steps gm
mcp list_campaigns
keep campaign "The Dimming Lamps" id
mcp list_scene_transitions {"campaignId":"<campaign>"}
answer "if the rope breaks"
mcp list_articles {"campaignId":"<campaign>"}
keep scene "Boarding in fog" id
```

- **Players** read the published scene, but not what comes next.

```steps player
signin
click link /^The Dimming Lamps/
gone in navigation "Campaign modes" link "Plan"
click in navigation "Campaign modes" link "Articles"
click treeitem "Boarding in fog"
see h2 "Boarding in fog"
gone region "What happens next?"
gone treeitem "The open sea"
graphql { myCampaigns { id name } }
keep gid myCampaigns "The Dimming Lamps" id
goto /campaigns/<gid>/plan
see text "Only the game masters plan the campaign"
shot plan-player
mcp list_scene_transitions {"campaignId":"<campaign>"}
lacks "if the rope breaks"
mcp get_article {"articleId":"<scene>"}
lacks "if the rope breaks"
```

## Gotchas

- The graph changes before it is saved: `settle` before `reload`.
- Drawing an arrow with the mouse is not driven. The editor of the scene has the same result.
- A click on a parent in the tree hits its child. Use `click in tree "Plan" text ="<name>"`.
