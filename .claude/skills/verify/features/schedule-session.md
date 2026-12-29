# Find a date for a session

A game master lets the players vote on dates and fixes one. Everybody hears about it in the bell.

## Sub-features

- `session-draft` creates a session without a date.
- `poll-open` starts a poll with free dates.
- `poll-vote` and `poll-propose` let players vote and propose another date.
- `poll-fix` makes a proposal the date of the session.
- `notification-bell` tells the others and is marked as read.
- `calendar` shows the sessions of a month, plans one on a free day and remembers the view.

## How to get to it (user POV)

- Campaign, `Sessions`: `New session`, `Without a date` or `Plan a session on <date>`.
- Campaign, `Sessions`, switch `Calendar`: an entry opens its session, a free day has `New session on <date>`.
- Page of the session: `Date of the session`, `Date poll…`, `Reopen the last poll`.
- `Upcoming sessions` on the dashboard, and the bell.
- MCP: `open_date_poll`, `vote_on_session_date`, `propose_session_date`, `fix_session_date`, `schedule_session`.

## Driving it with verify.ts

Preconditions: `run-session` and `invite-players` have passed on this launch.

- **Start the poll.**

```steps gm
signin
click link /^The Dimming Lamps/
see h1 "The Dimming Lamps"
click in navigation "Campaign modes" link "Sessions"
see h1 "Sessions"
click link "Without a date"
fill in form "New session" textbox /^Title/ "Poll night"
click in form "New session" button "Create"
see h2 "Poll night"
see button "Status: Draft"
click button "Date poll…"
click in dialog "Date poll" button "Start the poll"
see button "Status: Date poll"
text in list "Upcoming" link /Poll night/ "Date poll"
shot poll-open
```

- **Vote and propose another date** from the notification. A player can fix nothing.

```steps player
signin
click button /^Notifications, \d+ unread$/
click in dialog "Notifications" button /Greta Gamemaster started a date poll for Poll night/
see h2 "Poll night"
gone button /^Fix /
gone link "New session"
click in first group /^Your vote for/ button ="Yes"
see first text "Most votes"
click button /^Another date:/
see in dialog "Another date" button "Next month"
press "PageDown"
press "Enter"
click button ="Done"
see button /^Another date: .*07:00 PM/
click button "Propose date"
see text "Proposed by Paul Player"
settle
reload
see first text "Most votes"
see text "Proposed by Paul Player"
shot voted
```

- **Fix the date** with the most votes.

```steps gm
signin
click button /^Notifications, \d+ unread$/
click in dialog "Notifications" button /Paul Player proposed .* for Poll night/
see h2 "Poll night"
see in first row /Most votes/ text ="Yes"
click in first row /Most votes/ button /^Fix /
see button "Status: Scheduled"
gone table
reload
see button "Status: Scheduled"
gone table
shot fixed
```

- **Proof.** The player sees the date, reads the notification, and both are stored.

```steps player
signin
text in list "Upcoming sessions" link /Poll night/ "Scheduled"
click button /^Notifications, \d+ unread$/
see in dialog "Notifications" button /Poll night takes place on/
click button "Mark all as read"
see button ="Notifications"
reload
see button ="Notifications"
graphql { mySessions { title status proposals { votes { vote } } } myNotifications { kind isRead session { title } } }
answer /"Poll night",\s+"status": "SCHEDULED"/
answer "\"vote\": \"YES\""
answer "DATE_FIXED"
lacks "\"isRead\": false"
```

- **The calendar.** A free day opens the form of a new session with its date. The view stays after a reload, and a phone lists the month below.
  It ends on `List`, which the other journeys expect.

```steps gm
signin
click link /^The Dimming Lamps/
see h1 "The Dimming Lamps"
click in navigation "Campaign modes" link "Sessions"
click radio "Calendar"
see table /\d{4}$/
url "view=calendar"
click first button /^New session on /
see link "Back to the calendar"
fill in form "New session" textbox /^Title/ "Calendar night"
click in form "New session" button "Create"
see h2 "Calendar night"
see button "Status: Scheduled"
click link "Back to the calendar"
click in table /\d{4}$/ first link /Calendar night, Scheduled/
see h2 "Calendar night"
click link "Back to the calendar"
reload
see table /\d{4}$/
url "view=calendar"
shot calendar
size 375 800
see list /^Sessions in /
unscrolled main
shot calendar-phone
size 1440 900
click in table /\d{4}$/ first link /Calendar night, Scheduled/
click button "Delete Calendar night"
see table /\d{4}$/
click radio "List"
see list "Upcoming"
url "view=list"
```

## Gotchas

- `New session` opens the form with the next free date. `Create` with a date tells the players at once. Use `Without a date`
  for a poll. When there is no free date, the form has none and `Without a date` is not there.
- Everybody else also gets a mail about a new, moved or cancelled session, a fixed date and a new poll, but not about a proposal.
  Several changes give one mail, 5 seconds after the last one here and 5 minutes in production.
- The bell looks for news on load, when it is opened, when the tab becomes visible and, while it is visible, every 60 seconds.
- A game master cannot vote, and who acts gets no notification.
- A proposal counts as a vote for it. Two dates share `Most votes` here, hence `first`.
- Dates depend on today. Never check for a date.
- The rhythm suggests no date in a week that holds a session or an open poll, two weeks or a month for rarer rhythms.
- The chosen view is kept on the device, so end a drive on `List`.
