# Plan plots and scenes

A game master builds a plot from scenes, says what leads where, sees it as a graph and marks what was played. Players see none of this.

## Sub-features

- `plot-create` and `scene-create` create a plot with scenes.
- `scene-transition` says which scene comes next, and when.
- `graph-edit` changes and removes an arrow in the graph, with undo.
- `plot-npcs` assigns NPCs to a plot and to a scene. A scene shows those of the plots above it, a plot those of
  the plots and scenes below it, each with where it comes from. The other scenes of the plot do not get them.
- `plan-tree-expansion` opens and closes all plots at once.
- `scene-ready` marks a scene as fully prepared. `Scenes` of its plot show it.
- `scene-played` marks a scene or a plot as played, counts the scenes of a plot and hides what was played.
- `plot-side-plots` lists the plots below a plot under `Side plots`, with how much of each was played.
- `plot-suggestion` offers to mark a plot once all of its scenes are played, and never does so by itself.
- `plan-hidden` keeps the plan from players, also for a published scene.

## How to get to it (user POV)

- `Plan` in `Campaign modes` opens `Plots & scenes`.
- Command bar: `Go to planning`.
- A scene in the graph, or a link under `Comes from` and `What happens next?`.
- Page of a plot or a scene: `Add an NPC` under `NPCs`. The page of an NPC does the same from the other side, see `manage-npcs.md`.
- `New article` with the category `Plot` or `Scene`.
- Page of a plot or a scene: the switch `Played`. Above the tree in `Plan` and `Articles`: `Hide played` and
  `Filter by status`. `Expand all` and `Collapse all` stand right above it.
- Command bar on such a page: `Mark as played`, `Mark as not played`.
- `Run from here` on such a page leads the session from there, see `run-from-a-scene.md`.
- MCP: `set_article_played`, `set_scene_transitions`, `set_article_npc`, `list_scene_transitions`, `list_assigned_npcs`, and
  `isPlayed` of `list_articles` and `get_article`.

## Driving it with verify.ts

Preconditions: `invite-players` and `write-articles` have passed on this launch. The seed contains the NPC `Tallow`.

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
fill in form "New plot" textbox /^Name/ "The night ferry"
click in form "New plot" button "Create"
see h2 "The night ferry"
click button ="New scene"
fill in form "New scene" textbox /^Name/ "The open sea"
click in form "New scene" button "Create"
see h2 "The open sea"
click in tree "Plan" text ="The night ferry"
see h2 "The night ferry"
click button ="New scene"
fill in form "New scene" textbox /^Name/ "Boarding in fog"
click in form "New scene" button "Create"
see h2 "Boarding in fog"
```

- **Close and open all plots.** A single open branch keeps both buttons on.

```steps gm
click button "Collapse all"
gone treeitem "Boarding in fog"
gone treeitem "The missing wicks"
disabled button "Collapse all"
focused treeitem "The first dark night"
press "ArrowRight"
see treeitem "The missing wicks"
gone treeitem "Fog on the pier"
shot plan-partly-open
click button "Expand all"
see treeitem "Fog on the pier"
see treeitem "Boarding in fog"
disabled button "Expand all"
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

- **Mark a scene ready.** The scenes of its plot show it.

```steps gm
click in tree "Plan" text ="The open sea"
see h2 "The open sea"
click button "Change status: Draft"
click menuitemradio "Ready"
see button "Change status: Ready"
click in tree "Plan" text ="The night ferry"
see in region "Scenes" text "Ready"
shot scene-ready
```

- **NPCs of a plot and a scene.** `Tallow` joins the plot and shows in its scene, without a button to remove it there. A new NPC joins the scene
  only, is removed and brought back.

```steps gm
mcp list_campaigns
keep campaign "The Dimming Lamps" id
mcp create_article {"campaignId":"<campaign>","name":"Ilse Marrow","category":"Person"}
reload
click in tree "Plan" text ="The night ferry"
see h2 "The night ferry"
click in region "NPCs" button "Add an NPC"
click option /^Tallow/
see in region "NPCs" button "Remove Tallow from here"
click in tree "Plan" text ="Boarding in fog"
see h2 "Boarding in fog"
see in region "NPCs" link "Tallow"
see in region "NPCs" text "From The night ferry"
gone in region "NPCs" button "Remove Tallow from here"
click in region "NPCs" button "Add an NPC"
click option /^Ilse Marrow/
click in region "NPCs" button "Remove Ilse Marrow from here"
gone in region "NPCs" link "Ilse Marrow"
click button ="Undo"
see in region "NPCs" link "Ilse Marrow"
settle
reload
see in region "NPCs" button "Remove Ilse Marrow from here"
see in region "NPCs" text "From The night ferry"
shot scene-npcs-plan
```

- **The plot above** shows `Ilse Marrow` with the scene, without a button to remove her there. The other scene does not get her. Assigned to the
  plot she counts for every scene, and once removed there she comes from the scene again.

```steps gm
click in tree "Plan" text ="The night ferry"
see h2 "The night ferry"
see in region "NPCs" link "Ilse Marrow"
see in region "NPCs" text "From Boarding in fog"
gone in region "NPCs" button "Remove Ilse Marrow from here"
shot plot-npcs-from-scene
click in tree "Plan" text ="The open sea"
see h2 "The open sea"
see in region "NPCs" link "Tallow"
gone in region "NPCs" link "Ilse Marrow"
click in tree "Plan" text ="The night ferry"
see h2 "The night ferry"
click in region "NPCs" button "Add an NPC"
click option /^Ilse Marrow/
see in region "NPCs" button "Remove Ilse Marrow from here"
click in tree "Plan" text ="The open sea"
see h2 "The open sea"
see in region "NPCs" link "Ilse Marrow"
click in tree "Plan" text ="The night ferry"
see h2 "The night ferry"
click in region "NPCs" button "Remove Ilse Marrow from here"
see in region "NPCs" text "From Boarding in fog"
settle
reload
see in region "NPCs" text "From Boarding in fog"
```

- **The page of the NPC** names the plot too, and removes only from the scene.

```steps gm
click in region "NPCs" link "Ilse Marrow"
see h2 "Ilse Marrow"
see in list "Appears in" link "Boarding in fog"
see in list "Appears in" link "The night ferry"
see button "Remove from Boarding in fog"
gone button "Remove from The night ferry"
shot npc-appears-in-plot
click button "Remove from Boarding in fog"
gone in list "Appears in" link "The night ferry"
click button ="Undo"
see in list "Appears in" link "The night ferry"
settle
click in list "Appears in" link "The night ferry"
see h2 "The night ferry"
see in region "NPCs" text "From Boarding in fog"
```

- **Stored.**

```steps gm
mcp list_scene_transitions {"campaignId":"<campaign>"}
answer "if the rope breaks"
mcp list_articles {"campaignId":"<campaign>"}
keep scene "Boarding in fog" id
mcp list_assigned_npcs {"articleId":"<scene>"}
answer "Ilse Marrow"
answer "Tallow"
answer "The night ferry"
```

- **Mark what was played.** The plot is only suggested once both of its scenes are marked. Then what was played is hidden and shown again.

```steps gm
click in tree "Plan" text ="Boarding in fog"
see h2 "Boarding in fog"
unchecked switch ="Played"
click switch ="Played"
checked switch ="Played"
gone button "Mark plot as played"
click in tree "Plan" text ="The open sea"
see h2 "The open sea"
click switch ="Played"
see text "All scenes of The night ferry are played."
click in tree "Plan" text ="The night ferry"
see h2 "The night ferry"
see in region "Scenes" text "2 of 2 played"
see in tree "Plan" text "(2/2)"
unchecked switch ="Played"
shot plot-suggestion
click button "Mark plot as played"
checked switch ="Played"
gone button "Mark plot as played"
click switch "Hide played"
gone treeitem "The night ferry"
see treeitem "The missing wicks"
see in region "Scenes" text "All scenes of this plot have been played."
reload
checked switch "Hide played"
see in region "Scenes" text "All scenes of this plot have been played."
shot played-hidden
click in region "Scenes" button "Show all scenes"
see in region "Scenes" link "The open sea"
see treeitem "The night ferry"
mcp get_article {"articleId":"<scene>"}
answer /"isPlayed": true/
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
gone region "NPCs"
gone switch ="Played"
gone button /^Run from here/
gone switch "Hide played"
gone treeitem "The open sea"
graphql { myCampaigns { id name } }
keep gid myCampaigns "The Dimming Lamps" id
goto /campaigns/<gid>/plan
see text "Only the game masters plan the campaign"
shot plan-player
mcp list_scene_transitions {"campaignId":"<campaign>"}
lacks "if the rope breaks"
mcp list_articles {"campaignId":"<campaign>"}
lacks "The open sea"
mcp get_article {"articleId":"<scene>"}
lacks "if the rope breaks"
lacks /"isPlayed": (true|false)/
refused "Not found" mcp set_article_played {"articleId":"<scene>","isPlayed":false}
mcp list_assigned_npcs {"articleId":"<scene>"}
lacks "Ilse Marrow"
lacks "Tallow"
graphql { myCampaigns { id name articles { articleId name } } }
keep gscene myCampaigns "The Dimming Lamps" articles "Boarding in fog" articleId
graphql { node(id: "<gscene>") { ... on Article { name assignedNpcs { name } } } }
answer "Boarding in fog"
lacks "Ilse Marrow"
lacks "Tallow"
graphql { node(id: "<gscene>") { ... on Article { isPlayed playedAt } } }
answer /"isPlayed": null,\s+"playedAt": null/
```

## Gotchas

- The graph changes before it is saved: `settle` before `reload`.
- Drawing an arrow with the mouse is not driven. The editor of the scene has the same result.
- A click on a parent in the tree hits its child. Use `click in tree "Plan" text ="<name>"`.
