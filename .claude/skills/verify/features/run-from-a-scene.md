# Run the session from a scene or a plot

A game master reads a scene or a plot and leads the session from there with one click. The session opens with this scene, without a search for it.

## Sub-features

- `run-new` creates a session without a date when none is open, and starts it in this scene.
- `run-only` takes the only session that is not played, keeps its path and adds this scene.
- `run-choice` asks which session when several are open, the next one first, or takes a new one.
- `run-plot` starts with the first scene of a plot that is not played. The button names it.
- `run-no-jump` leaves a session where it is when its current scene already belongs to the plot.
- `run-once` keeps the path as it is when the browser goes back and forward or loads the page again.

## How to get to it (user POV)

- Page of a scene or a plot in `Plan` or `Articles`: `Run from here`, on top of the details.
- Command bar on such a page: `Run from here`.
- Not there: for players (see [Plan plots and scenes](plan-scenes.md)), for a plot without scenes, for articles of a world.

## Driving it with verify.ts

Preconditions: a fresh launch, or any launch: the journey brings a campaign of its own.

- **A campaign** with a plot of two scenes, a scene beside it and a plot without scenes.

```steps gm
graphql mutation { createCampaign(input: { newWorld: { kind: OWN, name: "Copper Marsh", appearance: { color: TEAL } }, kind: CAMPAIGN, name: "The Quiet Mill", pitch: "Wake the wheel.", ruleSystemId: "dnd-2024", startLevel: 1, party: { plannedPlayers: [] }, rhythm: { kind: BY_ARRANGEMENT, slots: [] }, appearance: { color: AMBER } }) { campaign { id } errors { ... on Error { message } } } }
keep mill createCampaign campaign id
mcp list_campaigns
keep millid "The Quiet Mill" id
mcp create_article {"campaignId":"<millid>","name":"The stopped wheel","category":"Plot"}
keep wheel id
mcp create_article {"campaignId":"<millid>","name":"Reeds at dusk","category":"Scene","parentId":"<wheel>"}
mcp create_article {"campaignId":"<millid>","name":"Under the axle","category":"Scene","parentId":"<wheel>"}
mcp create_article {"campaignId":"<millid>","name":"A night on the dam","category":"Scene"}
mcp create_article {"campaignId":"<millid>","name":"Loose threads","category":"Plot"}
```

- **No open session.** The plot names its first scene. A new session starts there and has no date.

```steps gm
signin
goto /campaigns/<mill>/plan
click in tree "Plan" text ="Loose threads"
see h2 "Loose threads"
gone button /^Run from here/
click in tree "Plan" text ="The stopped wheel"
see h2 "The stopped wheel"
see button ="Run from here: Reeds at dusk"
axe complementary "Details"
shot run-from-plot
click button ="Run from here: Reeds at dusk"
see h1 "Session 1"
see h2 "Reeds at dusk"
graphql { campaign(id: "<mill>") { sessions { title date plan { startScene { name } } run { path { sceneName } } } } }
answer /"title": "Session 1",\s+"date": null,\s+"plan": \{\s+"startScene": \{\s+"name": "Reeds at dusk"/
answer /"path": \[\]/
```

- **The only open session** is taken from the scene. Back, forward and a reload change nothing.

```steps gm
goto /campaigns/<mill>/plan
click in tree "Plan" text ="A night on the dam"
see h2 "A night on the dam"
click button ="Run from here"
see h1 "Session 1"
see h2 "A night on the dam"
text list "Path so far" /Reeds at dusk.*A night on the dam/
back
see button ="Run from here"
forward
see h1 "Session 1"
see h2 "A night on the dam"
settle
reload
see h2 "A night on the dam"
graphql { campaign(id: "<mill>") { sessions { title run { path { sceneName } } } } }
answer /"path": \[\s+\{\s+"sceneName": "Reeds at dusk"\s+\},\s+\{\s+"sceneName": "A night on the dam"\s+\}\s+\]/
shot run-from-scene
```

- **A session in the plot stays where it is.** It is in the second scene, the button names the first one.

```steps gm
click button "Other scene"
click option "Under the axle"
see h2 "Under the axle"
settle
goto /campaigns/<mill>/plan
click in tree "Plan" text ="The stopped wheel"
click button ="Run from here: Reeds at dusk"
see h1 "Session 1"
see h2 "Under the axle"
```

- **Several open sessions.** One with a date comes first. The played one is not offered. Escape changes nothing and gives the keyboard back.

```steps gm
graphql mutation { createSession(input: { campaignId: "<mill>", title: "Market day", date: "2999-01-08T19:00:00" }) { session { id } errors { ... on Error { message } } } }
graphql mutation { createSession(input: { campaignId: "<mill>", title: "Long gone", date: "2020-01-10T19:00:00" }) { session { id } errors { ... on Error { message } } } }
keep gone createSession session id
graphql mutation { markSessionPlayed(input: { id: "<gone>" }) { session { id status } errors { ... on Error { message } } } }
answer "PLAYED"
goto /campaigns/<mill>/plan
click in tree "Plan" text ="Reeds at dusk"
see h2 "Reeds at dusk"
click button ="Run from here"
text menu /Which session\?.*Market day.*Session 1.*Draft.*New session/
gone menuitem /Long gone/
axe menu
shot run-choice
press "Escape"
gone menu
focused button ="Run from here"
press "Enter"
click menuitem /^Market day/
see h1 "Market day"
see h2 "Reeds at dusk"
```

- **From the command bar,** with the keyboard only, into a new session.

```steps gm
goto /campaigns/<mill>/plan
click in tree "Plan" text ="Under the axle"
see h2 "Under the axle"
press "ControlOrMeta+p"
see dialog "Command bar"
type ">Run from here"
see in dialog "Command bar" option "Run from here"
press "Enter"
see menuitem "New session"
gone dialog "Command bar"
press "End"
press "Enter"
see h1 "Session 4"
see h2 "Under the axle"
```

- **What was played** moves the button of the plot on. On a phone the button and the menu fit, also with a long title.

```steps gm
graphql mutation { createSession(input: { campaignId: "<mill>", title: "The long evening on which the miller finally tells everybody the whole story" }) { session { id } errors { ... on Error { message } } } }
goto /campaigns/<mill>/plan
click in tree "Plan" text ="Reeds at dusk"
see h2 "Reeds at dusk"
click switch ="Played"
checked switch ="Played"
click in tree "Plan" text ="The stopped wheel"
see button ="Run from here: Under the axle"
size 390 844
touch on
tappable button ="Run from here: Under the axle"
click button ="Run from here: Under the axle"
see menuitem "New session"
unscrolled main
shot run-choice-phone
press "Escape"
gone menu
press "End"
press "ControlOrMeta+p"
see dialog "Command bar"
type ">Run from here"
see in dialog "Command bar" option /^Run from here/
press "Enter"
gone dialog "Command bar"
click menuitem /^Market day/
see h1 "Market day"
touch off
size 1440 900
```

## Gotchas

- The campaign stays, so journeys that count campaigns run before this one.
- A session in the past that is not played is still open and is offered after those to come.
