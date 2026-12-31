# Read the story so far

Players and game masters read all played sessions with the log entries they may read in one flow, newest or oldest first, and print it.

## Sub-features

- `story-ways` leads there from the overview, a played session and the command bar.
- `story-order` turns the order around and keeps it in the address.
- `story-filter` shows one kind of entry or the diary of one character.
- `story-secret` marks the secret part for game masters and hides it as the players see it.
- `story-private` shows a private entry to its author only.
- `story-collapse` closes an entry of a player.
- `story-empty` leads from a session without an entry to the editor.
- `story-links` links published names only for players.
- `story-paging` loads more sessions while scrolling, or with `Load more`.
- `story-print` prints it on A4 and Letter, the secret parts only on request.

## How to get to it (user POV)

- Overview of the campaign, `The story so far`.
- Page of a played session, region `Session log`, `The story so far`.
- Command bar: `Go to the story so far`.
- `Print the story` on the page, also in the command bar.

## Driving it with verify.ts

Preconditions: `write-session-log` has passed on this launch.

- **Stored entries.** A new session with a secret that stays closed and two names, one of them published, an empty session, ten older
  played sessions and a private diary of a character of the player.

```steps gm
signin
graphql { myCampaigns { id name sessions { id title } } }
keep lamps myCampaigns "The Dimming Lamps" id
keep log-night myCampaigns "The Dimming Lamps" sessions "Log night" id
graphql mutation { createArticle(input: { campaignId: "<lamps>", name: "Lantern Guild", category: ORGANISATION }) { article { id } errors { ... on Error { message } } } }
keep guild createArticle article id
graphql mutation { setArticleStatus(input: { id: "<guild>", status: PUBLISHED }) { errors { ... on Error { message } } } }
answer "\"errors\": null"
graphql mutation { createArticle(input: { campaignId: "<lamps>", name: "Silent Ferryman", category: PERSON }) { article { id } errors { ... on Error { message } } } }
answer "\"errors\": null"
graphql mutation { createSession(input: { campaignId: "<lamps>", title: "Lantern night", date: "2099-01-01T19:00:00" }) { session { id } errors { ... on Error { message } } } }
keep lantern createSession session id
graphql mutation { markSessionPlayed(input: { id: "<lantern>" }) { errors { ... on Error { message } } } }
answer "\"errors\": null"
graphql mutation { addSessionLog(input: { sessionId: "<lantern>", kind: GAME_MASTER, text: "The Lantern Guild meets the Silent Ferryman.", secret: "The ferryman lies." }) { errors { ... on Error { message } } } }
answer "\"errors\": null"
graphql mutation { createSession(input: { campaignId: "<lamps>", title: "Silent night", date: "2099-02-01T19:00:00" }) { session { id } errors { ... on Error { message } } } }
keep silent createSession session id
graphql mutation { markSessionPlayed(input: { id: "<silent>" }) { errors { ... on Error { message } } } }
answer "\"errors\": null"
graphql mutation { o01: createSession(input: { campaignId: "<lamps>", title: "Old night 01", date: "2020-01-01T19:00:00" }) { session { id } errors { ... on Error { message } } } o02: createSession(input: { campaignId: "<lamps>", title: "Old night 02", date: "2020-01-02T19:00:00" }) { session { id } errors { ... on Error { message } } } o03: createSession(input: { campaignId: "<lamps>", title: "Old night 03", date: "2020-01-03T19:00:00" }) { session { id } errors { ... on Error { message } } } o04: createSession(input: { campaignId: "<lamps>", title: "Old night 04", date: "2020-01-04T19:00:00" }) { session { id } errors { ... on Error { message } } } o05: createSession(input: { campaignId: "<lamps>", title: "Old night 05", date: "2020-01-05T19:00:00" }) { session { id } errors { ... on Error { message } } } o06: createSession(input: { campaignId: "<lamps>", title: "Old night 06", date: "2020-01-06T19:00:00" }) { session { id } errors { ... on Error { message } } } o07: createSession(input: { campaignId: "<lamps>", title: "Old night 07", date: "2020-01-07T19:00:00" }) { session { id } errors { ... on Error { message } } } o08: createSession(input: { campaignId: "<lamps>", title: "Old night 08", date: "2020-01-08T19:00:00" }) { session { id } errors { ... on Error { message } } } o09: createSession(input: { campaignId: "<lamps>", title: "Old night 09", date: "2020-01-09T19:00:00" }) { session { id } errors { ... on Error { message } } } o10: createSession(input: { campaignId: "<lamps>", title: "Old night 10", date: "2020-01-10T19:00:00" }) { session { id } errors { ... on Error { message } } } }
keep old01 o01 session id
keep old02 o02 session id
keep old03 o03 session id
keep old04 o04 session id
keep old05 o05 session id
keep old06 o06 session id
keep old07 o07 session id
keep old08 o08 session id
keep old09 o09 session id
keep old10 o10 session id
graphql mutation { p01: markSessionPlayed(input: { id: "<old01>" }) { session { id } errors { ... on Error { message } } } p02: markSessionPlayed(input: { id: "<old02>" }) { session { id } errors { ... on Error { message } } } p03: markSessionPlayed(input: { id: "<old03>" }) { session { id } errors { ... on Error { message } } } p04: markSessionPlayed(input: { id: "<old04>" }) { session { id } errors { ... on Error { message } } } p05: markSessionPlayed(input: { id: "<old05>" }) { session { id } errors { ... on Error { message } } } p06: markSessionPlayed(input: { id: "<old06>" }) { session { id } errors { ... on Error { message } } } p07: markSessionPlayed(input: { id: "<old07>" }) { session { id } errors { ... on Error { message } } } p08: markSessionPlayed(input: { id: "<old08>" }) { session { id } errors { ... on Error { message } } } p09: markSessionPlayed(input: { id: "<old09>" }) { session { id } errors { ... on Error { message } } } p10: markSessionPlayed(input: { id: "<old10>" }) { session { id } errors { ... on Error { message } } } }
lacks "\"message\""
```

```steps player
signin
graphql mutation { startOwnCharacter(input: { ruleSystemId: "dnd-2024" }) { character { id } errors { ... on Error { message } } } }
keep nim startOwnCharacter character id
graphql mutation { assignCharacter(input: { id: "<nim>", campaignId: "<lamps>" }) { errors { ... on Error { message } } } }
answer "\"errors\": null"
graphql mutation { changeCharacterName(input: { id: "<nim>", name: "Nim Ashby" }) { errors { ... on Error { message } } } }
answer "\"errors\": null"
graphql mutation { addSessionLog(input: { sessionId: "<log-night>", kind: DIARY, text: "Nobody may know I am afraid.", characterId: "<nim>" }) { errors { ... on Error { message } } } }
answer "\"errors\": null"
```

- **Ways in,** the newest session first.

```steps gm
goto /campaigns/<lamps>
click link "The story so far"
see h1 "The story so far"
above article "Silent night" article "Lantern night"
above article "Lantern night" article "Log night"
goto /campaigns/<lamps>/sessions/<log-night>
click in region "Session log" link "The story so far"
see article "Log night"
goto /campaigns/<lamps>
see h1 "The Dimming Lamps"
press "ControlOrMeta+p"
see dialog "Command bar"
type "story so far"
see in dialog "Command bar" option /^Go to the story so far/
press Enter
see h1 "The story so far"
```

- **The secret is marked,** the private diary is not there.

```steps gm
see in article "Lantern night" text "The ferryman lies."
see in article "Lantern night" text "Only game masters"
see in article "Log night" text "My torch is wet."
gone text "Nobody may know I am afraid."
see in article "Lantern night" link "Silent Ferryman"
min-width in article "Lantern night" text ="The ferryman lies." 900
shot story-gm
```

- **As the players see it** there is no secret and no link to the draft.

```steps gm
click switch "As the players see it"
url "as=players"
see in article "Lantern night" link "Lantern Guild"
gone text "The ferryman lies."
gone in article "Lantern night" link "Silent Ferryman"
see in article "Lantern night" text "Silent Ferryman"
shot story-preview
click switch "As the players see it"
see in article "Lantern night" text "The ferryman lies."
graphql { campaign(id: "<lamps>") { story(first: 50) { nodes { entries { text secret } } } } }
answer "The ferryman lies."
lacks "Nobody may know I am afraid."
```

- **The player** reads the own diary, marked, and closes it. Published names are links.

```steps player
goto /campaigns/<lamps>/story
see in article "Log night" text "Nobody may know I am afraid."
see in article "Log night" text "Only you"
min-width in article "Log night" text ="Nobody may know I am afraid." 900
gone text "The ferryman lies."
gone switch "As the players see it"
click in article "Log night" button /^Diary of Nim Ashby/
gone text "Nobody may know I am afraid."
click in article "Log night" button /^Diary of Nim Ashby/
see text "Nobody may know I am afraid."
gone in article "Lantern night" link "Silent Ferryman"
click in article "Lantern night" link "Lantern Guild"
see h2 "Lantern Guild"
graphql { campaign(id: "<lamps>") { story(first: 50) { nodes { entries { text secret } } } } }
answer "The keeper did it."
lacks "The ferryman lies."
```

- **More sessions load** while scrolling, and the order turns around.

```steps player
goto /campaigns/<lamps>/story
see article "Silent night"
gone article "Old night 01"
scroll article "Old night 04"
see article "Old night 01"
url "page=2"
click radio "Oldest first"
url "order=oldest"
above article "Old night 01" article "Old night 02"
reload
checked radio "Oldest first"
above article "Old night 01" article "Old night 02"
```

- **Filters.**

```steps player
click combobox "Show"
click option "Summaries"
see text "No entry matches this filter"
click button "Show everything"
see article "Old night 01"
click combobox "Show"
click option "Diary of Nim Ashby"
url "show=diary-"
see in article "Log night" text "Nobody may know I am afraid."
gone article "Lantern night"
click combobox "Show"
click option "Game master log"
see article "Lantern night"
gone text "Nobody may know I am afraid."
```

- **A session without an entry** leads to the editor.

```steps gm
goto /campaigns/<lamps>/story
click in article "Silent night" link "Write entry"
see h2 "Silent night"
see form "New game master log"
```

- **Phone width and German.**

```steps player
goto /campaigns/<lamps>/story
size 375 800
see article "Lantern night"
unscrolled article "Lantern night"
shot story-phone
size 1440 900
page /campaigns/<lamps>/story
goto /settings/appearance
click combobox "Language"
click option "Deutsch"
see h1 "Einstellungen"
settle
goto /campaigns/<lamps>/story
see h1 "Was bisher geschah"
see article "Lantern night"
shot story-german
goto /settings/appearance
click combobox "Sprache"
click option "English"
see h1 "Settings"
settle
```

- **Print.** Without the secret by default, with it after the switch.

```steps gm
goto /campaigns/<lamps>/story
see article "Old night 10"
click combobox "Show"
click option "Game master log"
gone article "Old night 10"
click link "Print the story"
see h1 "Print view"
see article "Lantern night"
gone text "The ferryman lies."
paper 1 A4
shot print-story
click radio "Letter"
paper 1 Letter
click switch "Print the secret parts"
see text "The ferryman lies."
see text "Only game masters"
paper 1 Letter
click radio "A4"
paper 1 A4
shot print-story-secrets
click link "Back"
see h1 "The story so far"
url "show=log"
```

## Gotchas

- Never click `Print`: it opens the dialog of the system.
- A player cannot tell from the story whether a session has entries that are hidden.
- After a filter wait for the new list before `Print the story`: the link takes the filter a moment after the click.
- After a filter `see` something before `gone`, the former list stays until the new one is there.
- Not driven: a failed load of a further page, and the print view of a player.
