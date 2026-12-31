# Change the settings of a person

A person sets theme, language, units, paper size and the mails once for the web app and the Studio, and signs out.

## Sub-features

- `settings-profile` shows name and address.
- `settings-theme`, `settings-language`, `settings-units` and `settings-paper` are stored for the account.
- `settings-language-texts` shows the texts of articles in the new language at once.
- `settings-paper-print` every print view starts with the chosen paper, A4 as long as nothing is chosen.
- `settings-mails` switches the mails about sessions on and off per kind. Notifications in the app always arrive.
- `settings-app` says on web how to install Lorewyrm, and that it looks for a new version by itself. The Studio has no such section.
- `studio-agent-settings` belongs to the Studio on this computer.
- `studio-updates` says whether the Studio can update itself.
- `sign-out` ends the session.

## How to get to it (user POV)

- `Profile and settings`, then `Settings`. The same menu has theme, language and `Sign out`, which is also under `Account`.
- Command bar: `Go to settings`, `Switch theme…`, `Switch language…`, `Switch units…`,
  `Switch paper size…`.
- Mails: the gear in the bell, or the last link of a mail about a session.
- Studio: `Agent settings` in the panel of the agent.

## Driving it with verify.ts

Preconditions: a fresh launch. No other journey of `gm` runs at the same time, because the language changes.

- **Change them.** The page is German at once and after a reload. Before the first choice no paper is stored and A4 is
  chosen.

```steps gm
signin
click button "Profile and settings"
click menuitem ="Settings"
see h1 "Settings"
text region "Profile" "Greta Gamemaster"
text region "Profile" "gm@verify.example"
click in navigation "Settings sections" link "Appearance"
click radio "Dark"
click radio "Metric"
checked radio "A4"
graphql { myPreferences { paperFormat } }
answer /"paperFormat":\s*null/
click radio "Letter"
click combobox "Language"
click option "Deutsch"
see h1 "Einstellungen"
settle
reload
see h1 "Einstellungen"
text combobox "Sprache" "Deutsch"
checked radio "Letter"
shot german-dark
graphql { myPreferences { theme locale measurementSystem paperFormat } }
answer "DARK"
answer /"locale":\s*"de"/
answer "METRIC"
answer /"paperFormat":\s*"LETTER"/
```

- **Units.** The range of a spell is shown in meters.

```steps gm
click combobox "Sprache"
click option "English"
see h1 "Settings"
settle
goto /
click link /^The Dimming Lamps/
click in navigation "Tools" button "Compendium"
fill in complementary "Tool: Compendium" searchbox "Search the compendium" "ember"
click in complementary "Tool: Compendium" button /Ember Dart/
see in complementary "Tool: Compendium" text "18 m"
click in complementary "Tool: Compendium" button ="Close"
```

- **Texts of articles follow** the language, without a reload. The article is created for this, with a German name of its own.

```steps gm
mcp list_campaigns
keep campaign "The Dimming Lamps" id
mcp create_article {"campaignId":"<campaign>","name":"The lamp oil","category":"Item"}
keep oil id
mcp update_article {"articleId":"<oil>","name":"Das Lampenöl","category":"Item","language":"de"}
goto /
click link /^The Dimming Lamps/
click in navigation "Campaign modes" link "Plan"
click in navigation "Planning" link "Articles"
click treeitem "The lamp oil"
see h2 "The lamp oil"
press "ControlOrMeta+Shift+p"
see dialog "Command bar"
type "Switch language"
click option /^Switch language/
click option "Language: Deutsch"
see h2 "Das Lampenöl"
press "ControlOrMeta+Shift+p"
see dialog "Befehlsleiste"
type "Sprache wechseln"
click option /^Sprache wechseln/
click option "Sprache: English"
see h2 "The lamp oil"
settle
```

- **The menu of the avatar** switches the language at once, also without a connection: the page and the menu itself. Without a
  connection the choice cannot be saved, which logs an error.

```steps gm
goto /settings/appearance
see h1 "Settings"
settle
offline
click button "Profile and settings"
press "ArrowUp"
press "ArrowUp"
press "ArrowRight"
see menuitemradio "Deutsch"
press "Enter"
see h1 "Einstellungen"
click button "Profil und Einstellungen"
see menuitem ="Einstellungen"
see menuitem "Sprache: Deutsch"
see menuitem "Abmelden"
shot menu-german
press "ArrowUp"
press "ArrowUp"
press "ArrowRight"
see menuitemradio "English"
press "ArrowDown"
press "Enter"
see h1 "Settings"
click button "Profile and settings"
see menuitem ="Settings"
see menuitem "Language: English"
see menuitem "Sign out"
see menuitemradio "Dark"
shot menu-english
press "Escape"
expect-error /ERR_INTERNET_DISCONNECTED|the connection is cut/
online
```

- **A print view** starts with the chosen paper.

```steps gm
goto /
click link /^The Dimming Lamps/
click in navigation "Campaign modes" link "Plan"
click in navigation "Planning" link "Stat blocks"
click link /^Wax Guard/
click link "Print card"
see h1 "Print view"
checked radio "Letter"
paper 1 Letter
shot print-preferred-letter
```

- **The command bar** chooses the paper as well.

```steps gm
goto /settings/appearance
checked radio "Letter"
press "ControlOrMeta+Shift+p"
type "paper size"
click option "Paper size: A4"
checked radio "A4"
press "ControlOrMeta+Shift+p"
type "paper size"
click option "Paper size: Letter"
checked radio "Letter"
settle
graphql { myPreferences { paperFormat } }
answer /"paperFormat":\s*"LETTER"/
```

- **Mails.** All kinds are on until the person switches one off, which is stored for the account.

```steps gm
click button /^Notifications/
click in dialog "Notifications" link "Notification settings"
see h1 "Settings"
checked switch "New sessions"
checked switch "Date polls"
checked switch "Fixed dates"
checked switch "Moved sessions"
checked switch "Cancelled sessions"
click switch "Date polls"
click switch "Moved sessions"
settle
reload
see switch "Date polls"
shot settings-mails
graphql { myPreferences { mutedMails } }
answer "POLL_OPENED"
answer "SESSION_MOVED"
lacks "SESSION_CREATED"
click switch "Date polls"
click switch "Moved sessions"
settle
graphql { myPreferences { mutedMails } }
answer /"mutedMails":\s*\[\s*\]/
```

- **The app itself,** on web. The browser of the drive offers no installation, so the settings say how to do it by hand.

```steps gm on web
signin
goto /settings/profile
click in navigation "Settings sections" link ="App"
see text "Install Lorewyrm"
see text "Open the menu of the browser and choose to install this page as an app."
see text "Lorewyrm looks for a new version by itself."
shot settings-app
```

- **The same account in the Studio,** with the settings that exist only there.

```steps gm on studio
signin
goto /
click link /^The Dimming Lamps/
click in navigation "Tools" button "Compendium"
fill in complementary "Tool: Compendium" searchbox "Search the compendium" "ember"
click in complementary "Tool: Compendium" button /Ember Dart/
see in complementary "Tool: Compendium" text "18 m"
click in complementary "Tool: Compendium" button ="Close"
goto /settings/appearance
checked radio "Letter"
goto /
click link /^The Dimming Lamps/
click in navigation "Campaign modes" link "Plan"
click in navigation "Planning" link "Stat blocks"
click link /^Wax Guard/
click link "Print card"
see h1 "Print view"
checked radio "Letter"
paper 1 Letter
shot studio-print-letter
goto /settings/agent
see button /^Claude.*In use/
click combobox "Access to files"
click option ="Read"
text combobox "Access to files" /^Read$/
reload
text combobox "Access to files" /^Read$/
click combobox "Access to files"
click option ="Off"
text combobox "Access to files" "Off"
click button ="Test"
see text /Claude Code answered after/
click in navigation "Settings sections" link "Updates"
see text "Only the installed app for macOS updates itself."
```

- **Put them back and sign out.**

```steps gm
goto /settings/appearance
click radio "Imperial"
click radio "System"
click radio "A4"
settle
graphql { myPreferences { theme locale measurementSystem paperFormat } }
answer "SYSTEM"
answer /"locale":\s*"en"/
answer "IMPERIAL"
answer /"paperFormat":\s*"A4"/
click in navigation "Settings sections" link "Account"
click button "Sign out"
see button "Sign in"
reload
see button "Sign in"
signin
```

## Gotchas

- `signin` knows only the English names. When the journey stops in German, launch again.
- Before the first choice no units and no paper are stored. The app shows feet for English and prints on A4.
- The Studio has no PDF to count: `paper` checks there what is cut off or too small, not the size of the page.
- What a switch does to a mail is proven in `schedule-session`.
- The menu of the language closes when the pointer jumps. Use the keyboard or the settings page.
- Signing out in the Studio ends all sessions of the agent.
