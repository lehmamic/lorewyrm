# Update the Studio

The Studio finds a new version, downloads it and says that it is ready. It restarts only when no agent is working, no input is
unsaved and no save is under way.

## Sub-features

- `update-check` looks for a version by hand.
- `update-download` downloads it.
- `update-notice` offers the restart from every page.
- `update-refused` refuses the restart while an agent works, input is unsaved or a change is being saved.

## How to get to it (user POV)

- Studio: `Settings`, `Updates`.
- Command bar: `Check for updates`, `Restart and update`.
- To get the Studio, in the web app on a Mac only: `Download for Mac` in the notice on the dashboard, `Download Studio for Mac` in the menu
  `Profile and settings` and in the command bar. Not driven, it needs a browser on macOS.
- With automatic updates the Studio looks by itself and downloads in the background. Then only the button `Update` in the header shows it.

## Driving it with verify.ts

Preconditions: none. Every block says `with update 9.9.0`: the Studio then starts with a stand-in for the update server that offers this
version, with automatic updates off. `mcp` and `agent` steps need the head too, without it the Studio starts again and the agent session ends.

- **Look for it and download it.**

```steps gm on studio with update 9.9.0
signin
goto /settings/updates
see h1 "Settings"
see switch "Automatic updates"
text combobox "Channel" "Stable versions"
gone button ="Update"
click button "Check for updates"
see text "Version 9.9.0 is available."
see text /Last check: /
click button ="Download"
see button "Restart and update"
see button ="Update"
shot downloaded
```

- **An agent works.** The notice offers the restart from any page, and the Studio refuses it.

```steps gm on studio with update 9.9.0
goto /
click in navigation "Tools" button "Agent"
click in complementary "Tool: Agent" button "Start session"
see in complementary "Tool: Agent" tab /^Running/
click button ="Update"
see dialog "Version 9.9.0 is ready"
click in dialog "Version 9.9.0 is ready" button "Restart and update"
text in dialog "Version 9.9.0 is ready" alert "An agent is still working."
shot refused
press "Escape"
gone dialog "Version 9.9.0 is ready"
see in complementary "Tool: Agent" tab /^Running/
```

- **End the agent.**

```steps gm on studio with update 9.9.0
click in complementary "Tool: Agent" button ="End"
see in complementary "Tool: Agent" button "Start session"
click in complementary "Tool: Agent" button "Close"
gone complementary "Tool: Agent"
```

## Gotchas

- Never click `Restart and update` without a running agent: the stand-in installs nothing, so it proves nothing.
- Every other journey runs without an update. `change-settings` sees `Only the installed app for macOS updates itself.`
- Not driven: the refusal because of unsaved input or a running save, the real update server, installing, the automatic search and the
  channels: `studio-updater.test.ts` and `updates.test.tsx`.
