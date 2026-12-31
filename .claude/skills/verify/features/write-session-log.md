# Write a session log

After a session the log of the game master opens to the group, its secret part only when it is released. Players share their own diary entries when they want to.

## Sub-features

- `log-gm-write` writes a log with a secret part.
- `log-after-session` shows it to the group once the session was played.
- `log-layout` puts the log below the preparation before the session was played, and beside it afterwards.
- `log-secret-release` opens the secret part.
- `log-player-private` keeps a diary entry to its author.
- `log-player-release` shows it to the group.
- `log-start-page` leads from the start page to an entry others shared, without the secret part in the preview.

## How to get to it (user POV)

- Page of the session, region `Session log`, `Write log`.
- Command bar: `Write session log`.
- Start page, region `New session logs`, a click on an entry.
- `Write entry` at a session without an entry in the story so far: driven by `read-the-story`.
- MCP: `add_session_log`, `list_session_logs`, `update_session_log`, `delete_session_log`, `restore_session_log`, `release_session_log`,
  `release_session_log_secret`.

## Driving it with verify.ts

Preconditions: `run-session` and `invite-players` have passed on this launch.

- **Write the log** before the session was played.

```steps gm
signin
click link /^The Dimming Lamps/
see h1 "The Dimming Lamps"
click in navigation "Campaign modes" link "Sessions"
see h1 "Sessions"
click link "New session"
fill in form "New session" textbox /^Title/ "Log night"
click in form "New session" button "Create"
see h2 "Log night"
see button "Status: Scheduled"
click in region "Session log" link "Write log"
fill in form "New game master log" textbox "Text" "The lamps went out."
fill in form "New game master log" textbox "Secret part" "The keeper did it."
click in form "New game master log" button "Create"
text article "Game master log" "Visible after the session"
see in article "Game master log" text "Only game masters"
above complementary "Preparation" region "Session log"
min-width in article "Game master log" text ="The lamps went out." 700
shot before-played
```

- **Players** do not see it yet.

```steps player
signin
click link /^The Dimming Lamps/
see h1 "The Dimming Lamps"
click in navigation "Campaign modes" link "Sessions"
click link /Log night/
see h2 "Log night"
see text "No log entry here yet."
gone article "Game master log"
```

- **Mark the session as played.**

```steps gm
click button "Mark as played"
see button "Status: Played"
text article "Game master log" "Visible to the group"
beside region "Session log" complementary "Preparation" 40
unscrolled complementary "Preparation"
shot after-played
size 375 800
above region "Session log" complementary "Preparation"
unscrolled main
shot after-played-phone
size 1440 900
```

- **The secret stays secret,** in the app and over MCP.

```steps player
reload
text article "Game master log" "The lamps went out."
gone region "Secret part"
min-width in article "Game master log" text ="The lamps went out." 700
shot secret-hidden
mcp list_campaigns
keep campaign "The Dimming Lamps" id
mcp list_sessions {"campaignId":"<campaign>"}
keep session "Log night" id
mcp list_session_logs {"sessionId":"<session>"}
answer "The lamps went out."
lacks "The keeper did it."
```

- **Release the secret part.**

```steps gm
click switch "Players may read the secret part after the session"
gone in article "Game master log" text "Only game masters"
settle
reload
see article "Game master log"
gone in article "Game master log" text "Only game masters"
```

- **The player** reads it and writes a diary entry.

```steps player
reload
text region "Secret part" "The keeper did it."
click in region "Session log" link "Write log"
fill in form "New entry" textbox "Text" "My torch is wet."
click in form "New entry" button "Create"
text article "Diary" "Only you"
```

- **The game master** does not see the entry

```steps gm
reload
see article "Game master log"
gone article "Diary"
```

- until the player shows it to the group.

```steps player
click switch "Show to the group"
text article "Diary" "Visible to the group"
settle
```

- **Proof.**

```steps gm
reload
text article "Diary" "My torch is wet."
shot released
mcp list_session_logs {"sessionId":"<session>"}
answer "My torch is wet."
```

- **From the start page** the player finds the log of the game master. The preview has no secret part, although it is released.

```steps player
goto /
description in region "New session logs" link /^Game master log .*Log night/ "The lamps went out."
gone in region "New session logs" text "The keeper did it."
graphql { newSessionLogs { text } }
lacks "The keeper did it."
size 320 800
unscrolled region "New session logs"
shot start-page-logs
size 1440 900
click in region "New session logs" link /^Game master log .*Log night/
see h2 "Log night"
focused article "Game master log"
```

- **The game master** finds the diary there, not the own log.

```steps gm
goto /
see in region "New session logs" link /^Diary .*Log night/
gone in region "New session logs" link /^Game master log .*Log night/
click in region "New session logs" link /^Diary .*Log night/
see h2 "Log night"
focused article "Diary"
```

## Gotchas

- Only a session with a date can be marked as played, also one in the future.
- A log with nothing but a secret part stays invisible until it is released.
- Players write diary, summary and notes, a game master only the log.
- After a `reload`, `see` something before `gone`, otherwise it passes on the empty page.
- The start page shows the five newest entries of others from the last 30 days, never your own.
- Not driven: changing and deleting an entry, and the character of a diary.
