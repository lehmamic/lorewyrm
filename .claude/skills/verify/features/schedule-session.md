# Find a date for a session

A game master lets the players vote on dates and fixes one. Everybody hears about it in the bell and by mail.

## Sub-features

- `session-draft` creates a session without a date.
- `poll-open` starts a poll with free dates.
- `poll-vote` and `poll-propose` let players vote and propose another date.
- `poll-fix` makes a proposal the date of the session.
- `notification-bell` tells the others. Everything counts as read once the bell was open, and the news of a session once that session was open.
- `notification-cancelled` takes back the news of a deleted session. Who knew of it reads only that it is cancelled, `Undo` brings the news back.
- `notification-delete` deletes one notification or all of them, with `Undo`.
- `session-mail` tells the others by mail about a new, moved or cancelled session, a new poll and a fixed date, unless they switched that kind off.
- `calendar-file` adds the date to the calendar of the reader: as a file of the mail, which later mails move or remove, and as a download.
- `calendar` shows the sessions of a month, plans one on a free day and remembers the view.

## How to get to it (user POV)

- Campaign, `Sessions`: `New session`, `Without a date` or `Plan a session on <date>`.
- Campaign, `Sessions`, switch `Calendar`: an entry opens its session, a free day has `New session on <date>`.
- Page of the session: `Date of the session`, `Date poll…`, `Cancel the poll`, `Reopen the last poll`. In a poll the game master has `Add date`
  and `Remove <date>`, a player `Propose date`.
- `Upcoming sessions` on the dashboard, the bell, and `Show notifications` in the command bar.
- The button of a mail opens the session, its last link the settings `Notifications`. The gear in the bell leads there too.
- Page of a session with a date: `Add to calendar`, and `Add session to calendar` in the command bar. Every member has it.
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
click in dialog "Notifications" button /^Greta Gamemaster started a date poll for Poll night/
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

- **The mail about the poll** opens the session. Its last link leads to the settings, where the player switches off the mails about cancelled sessions.

```steps player on web
signin
mail "Date poll for"
see h2 "Poll night"
mail "Date poll for" "Choose which mails you get"
see h1 "Settings"
checked switch "Date polls"
click switch "Cancelled sessions"
settle
reload
see switch "Cancelled sessions"
graphql { myPreferences { mutedMails } }
answer /"mutedMails":\s*\[\s*"SESSION_CANCELLED"\s*\]/
shot mails-muted
```

- **Fix the date** with the most votes.

```steps gm
signin
click button /^Notifications, \d+ unread$/
click in dialog "Notifications" button /^Paul Player proposed .* for Poll night/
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

- **Proof.** The player sees the date and opens the bell. That reads everything, what is new stays marked until the bell closes, and both are stored.

```steps player
signin
text in list "Upcoming sessions" link /Poll night/ "Scheduled"
click button /^Notifications, \d+ unread$/
see in dialog "Notifications" button /^Poll night takes place on .*\(new\)/
see button ="Notifications"
shot notifications
press "Escape"
gone dialog "Notifications"
reload
click button ="Notifications"
see in dialog "Notifications" button /^Poll night takes place on/
gone in dialog "Notifications" button /\(new\)/
press "Escape"
graphql { mySessions { title status proposals { votes { vote } } } notificationCenter { unreadCount notifications { kind isRead session { title } } } }
answer /"Poll night",\s+"status": "SCHEDULED"/
answer "\"vote\": \"YES\""
answer "DATE_FIXED"
lacks "\"isRead\": false"
```

- **The calendar file.** The mail about the poll has none, the one about the date has. The download holds the same event.

```steps player on web
signin
mail-file "“Poll night” has a date" /METHOD:REQUEST[\s\S]*SUMMARY:Poll night \(The Dimming Lamps\)[\s\S]*STATUS:CONFIRMED/
mail "“Poll night” has a date"
see h2 "Poll night"
download button "Add to calendar" /^Poll night\.ics\n[\s\S]*METHOD:PUBLISH[\s\S]*URL:http\S+\/sessions\//
shot calendar-file
```

- **Delete notifications.** One or all go at once, and `Undo` brings them back. The bell stays open.

```steps player
signin
press "ControlOrMeta+Shift+p"
see dialog "Command bar"
type "Show notifications"
see option "Show notifications"
press "Enter"
gone dialog "Command bar"
click in dialog "Notifications" button /^Delete notification: Poll night takes place on/
see text ="Deleted the notification"
gone in dialog "Notifications" button /^Poll night takes place on/
see in dialog "Notifications" button /^Greta Gamemaster started a date poll for Poll night/
click button "Undo"
see in dialog "Notifications" button /^Poll night takes place on/
click in dialog "Notifications" button "Delete all"
see in dialog "Notifications" text "You have no notifications."
shot notifications-empty
settle
graphql { notificationCenter { totalCount } }
answer /"totalCount":\s*0/
click button "Undo"
see in dialog "Notifications" button /^Poll night takes place on/
click in dialog "Notifications" button "Delete all"
see in dialog "Notifications" text "You have no notifications."
settle
reload
click button ="Notifications"
see in dialog "Notifications" text "You have no notifications."
click in dialog "Notifications" link "Notification settings"
see h1 "Settings"
gone dialog "Notifications"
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
click radio "List"
see list "Upcoming"
url "view=list"
```

- **A deleted session takes its news back.** The mail proves that the quiet period is over, so the player knows of `Calendar night`. Taking its deletion
  back leaves the bell as it was. `Hasty night` is gone before anybody knew of it.

```steps player on web
signin
mail "New session “Calendar night”"
see h2 "Calendar night"
```

```steps gm
signin
click link /^The Dimming Lamps/
see h1 "The Dimming Lamps"
click in navigation "Campaign modes" link "Sessions"
click link /Calendar night/
click button "Delete Calendar night"
click button "Undo"
see link /Calendar night/
click link "New session"
fill in form "New session" textbox /^Title/ "Hasty night"
click in form "New session" button "Create"
click button "Delete Hasty night"
see h1 "Sessions"
gone link /Hasty night/
```

```steps player
signin
click button /^Notifications/
see in dialog "Notifications" button /^New session: Calendar night on/
gone in dialog "Notifications" button /^Calendar night on .* is cancelled/
gone in dialog "Notifications" button /Hasty night/
shot notifications-restored
settle
graphql { notificationCenter { totalCount unreadCount notifications { kind session { title } } } }
answer /"totalCount":\s*1,\s*"unreadCount":\s*0/
lacks "Hasty night"
```

```steps gm
signin
click link /^The Dimming Lamps/
see h1 "The Dimming Lamps"
click in navigation "Campaign modes" link "Sessions"
click link /Calendar night/
click button "Delete Calendar night"
see h1 "Sessions"
gone link /Calendar night/
```

- **Move the date.** The time changes and the day stays.

```steps gm
signin
click link /^The Dimming Lamps/
see h1 "The Dimming Lamps"
click in navigation "Campaign modes" link "Sessions"
click link /Poll night/
see h2 "Poll night"
click button /^Date of the session/
fill textbox "Time" "20:30"
press "Enter"
click button "Move session"
gone button "Move session"
settle
reload
see button /^Date of the session.*08:30 PM/
```

- **Moved and cancelled.** The mail about the move opens the session, which reads its notification and leaves the others. The cancelled session has
  no mail, because the player switched that kind off, but a notification. It leads to the sessions of the campaign.

```steps player on web
signin
see button /^Notifications, \d+ unread$/
mail-file "has been moved" /METHOD:REQUEST[\s\S]*DTSTART:\d{8}T203000\n/
mail "has been moved"
see h2 "Poll night"
no-mail "is cancelled"
click button /^Notifications, \d+ unread$/
see in dialog "Notifications" button /^Calendar night on .* is cancelled.*\(new\)/
gone in dialog "Notifications" button /^New session: Calendar night on/
gone in dialog "Notifications" button /Hasty night/
see in dialog "Notifications" button /^Poll night has moved to/
gone in dialog "Notifications" button /^Poll night has moved to .*\(new\)/
shot notifications-moved
click in dialog "Notifications" button /^Calendar night on .* is cancelled/
see h1 "Sessions"
gone h2 "Calendar night"
see button ="Notifications"
goto /settings/notifications
click switch "Cancelled sessions"
settle
graphql { myPreferences { mutedMails } }
answer /"mutedMails":\s*\[\s*\]/
```

## Gotchas

- `New session` opens the form with the next free date. `Create` with a date tells the players at once. Use `Without a date`
  for a poll. When there is no free date, the form has none and `Without a date` is not there.
- Everybody else also gets a mail about a new, moved or cancelled session, a fixed date and a new poll, but not about a proposal.
  Several changes give one mail, 5 seconds after the last one here and 5 minutes in production.
- The time in a calendar file has no zone, and a session there lasts four hours. Every mail about a session has the same `UID` in it.
- A session that is deleted counts as cancelled, but only for who knew of it: they had read its news, or the news was as old as the mails wait.
- `Undo` within that time takes the cancellation away. Later everybody reads that the session takes place again.
- A deleted draft, a played session or one in the past gives no new notification.
- `no-mail` proves nothing before a later mail has arrived.
- The bell looks for news on load, when it is opened, when the page of a session opens, when the tab becomes visible and, while it is visible, every 60 seconds.
- A game master cannot vote, and who acts gets no notification.
- A proposal counts as a vote for it. Two dates share `Most votes` here, hence `first`.
- Dates depend on today. Never check for a date.
- The rhythm suggests no date in a week that holds a session or an open poll, two weeks or a month for rarer rhythms.
- The chosen view is kept on the device, so end a drive on `List`.
