# Change the settings of a person

A person sets theme, language and units once for the web app and the Studio, and signs out.

## Sub-features

- `settings-profile` shows name and address.
- `settings-theme`, `settings-language` and `settings-units` are stored for the account.
- `studio-agent-settings` belongs to the Studio on this computer.
- `studio-updates` says whether the Studio can update itself.
- `sign-out` ends the session.

## How to get to it (user POV)

- `Profile and settings`, then `Settings`. The same menu has theme, language and `Sign out`.
- Command bar: `Go to settings`, `Switch theme…`, `Switch language…`, `Switch units…`.
- Studio: `Agent settings` in the panel of the agent.

## Driving it with verify.ts

Preconditions: a fresh launch. No other journey of `gm` runs at the same time, because the language changes.

- **Change them.** The page is German at once and after a reload.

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
click combobox "Language"
click option "Deutsch"
see h1 "Einstellungen"
settle
reload
see h1 "Einstellungen"
text combobox "Sprache" "Deutsch"
shot german-dark
graphql { myPreferences { theme locale measurementSystem } }
answer "DARK"
answer /"locale":\s*"de"/
answer "METRIC"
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
settle
graphql { myPreferences { theme locale measurementSystem } }
answer "SYSTEM"
answer /"locale":\s*"en"/
answer "IMPERIAL"
click in navigation "Settings sections" link "Account"
click button "Sign out"
see button "Sign in"
reload
see button "Sign in"
signin
```

## Gotchas

- `signin` knows only the English names. When the journey stops in German, launch again.
- Before the first choice no units are stored, and the app shows feet for English.
- `Notifications` are kept on the device only and send nothing yet.
- The menu of the language closes when the pointer jumps. Use the settings page.
- Signing out in the Studio ends all sessions of the agent.
