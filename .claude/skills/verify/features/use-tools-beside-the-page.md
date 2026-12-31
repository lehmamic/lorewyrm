# Use tools beside the page

A person looks something up beside the page without leaving it, and fetches the newest data without a reload.

## Sub-features

- `tool-compendium` searches and opens entries in the panel.
- `tool-books` shows the shelf, searches in the books and reads them in the panel. Driven by `unlock-books` for an unlocked book.
- `tool-details` shows what was chosen on the page, with `Back` and `Forward` through what was shown before.
- `tool-kept` stays open on the next page and after a reload, in a window from 1024 px.
- `tool-width` changes the width by the edge of the panel, with the mouse or the keyboard, and keeps it on the device.
- `tool-input` keeps what is typed on a sheet in the panel while another detail is shown and while the panel is closed. Driven by
  `take-notes`.
- `tool-phone` opens as a dialog on a phone, with the navigation still usable.
- `view-refresh` fetches new data and keeps input.
- The compendium beside the page heads one type by the groups of the rule system, as the compendium page does.

## How to get to it (user POV)

- Navigation `Tools`: `Compendium`, `Books` and `Details`. On a phone the button `Tools`.
- Command bar: `Open tool: Compendium`, `Open tool: Books`, `Open tool: Details`, `Close the tool panel`.
- A linked name in a text, a row of the compendium, or a hit from the compendium in the command bar.
- In a running session also `Live notes`, ⌘J or Ctrl J, see [Run a session with a fight](run-session.md).
- In a running session also a card, or a hit in the command bar that belongs to the campaign.
- Refresh: the button, ⌘R or Ctrl R, or the command.

## Driving it with verify.ts

Preconditions: a fresh launch.

- **Look something up.** The search stays when the tool changes.

```steps gm
signin
click link /^The Dimming Lamps/
see h1 "The Dimming Lamps"
click in navigation "Tools" button "Compendium"
fill in complementary "Tool: Compendium" searchbox "Search the compendium" "ember"
click in complementary "Tool: Compendium" button /Ember Dart/
see in complementary "Tool: Compendium" h2 "Ember Dart"
url /tool=compendium&entry=/
click in complementary "Tool: Compendium" button "Back"
value in complementary "Tool: Compendium" searchbox "Search the compendium" "ember"
click in navigation "Tools" button "Details"
see in complementary "Tool: Details" text "Nothing chosen yet"
click in navigation "Tools" button "Compendium"
value in complementary "Tool: Compendium" searchbox "Search the compendium" "ember"
```

- **Refresh.** Somebody else writes over MCP. The search text that is still there proves that the page was not loaded again.

```steps gm
click in navigation "Campaign modes" link "Plan"
click in navigation "Planning" link "Articles"
see treeitem "The wax cellar"
mcp list_campaigns
keep campaign "The Dimming Lamps" id
mcp create_article {"campaignId":"<campaign>","name":"The harbour bell","category":"Item"}
gone treeitem "The harbour bell"
click button ="Refresh"
see treeitem "The harbour bell"
mcp create_article {"campaignId":"<campaign>","name":"The rope ladder","category":"Item"}
press "ControlOrMeta+r"
see treeitem "The rope ladder"
value in complementary "Tool: Compendium" searchbox "Search the compendium" "ember"
shot refreshed
```

- **Width.** The panel starts with 480 px, and the edge follows the mouse.

```steps gm
style complementary "Tool: Compendium" width "480px"
drag separator "Width of the tool panel" by -100 0
style complementary "Tool: Compendium" width "580px"
```

- **After a reload** the panel is still open and as wide as before, and once closed it stays closed. `Home` gives it the smallest width.

```steps gm
reload
see complementary "Tool: Compendium"
style complementary "Tool: Compendium" width "580px"
focus separator "Width of the tool panel"
press "Home"
style complementary "Tool: Compendium" width "320px"
drag separator "Width of the tool panel" by -80 0
style complementary "Tool: Compendium" width "400px"
click in navigation "Tools" button "Compendium"
gone complementary "Tool: Compendium"
reload
see treeitem "The wax cellar"
gone complementary "Tool: Compendium"
graphql { myCampaigns { articles { name } } }
answer "The rope ladder"
```

- **Read a book.** The page stays. The place is kept in the URL, on the next page and after a reload, and `Open` leads to the large reader.

```steps gm
click in navigation "Tools" button "Books"
see in complementary "Tool: Books" link /Sample Reference Document/
gone link /Sample Handbook/
shot books-shelf
fill in complementary "Tool: Books" searchbox "Search in all books" "lantern"
click in complementary "Tool: Books" link "Rolling dice"
see in complementary "Tool: Books" h3 "Rolling dice"
see treeitem "The wax cellar"
click in complementary "Tool: Books" button "Back"
value in complementary "Tool: Books" searchbox "Search in all books" "lantern"
click in complementary "Tool: Books" link "Rolling dice"
click in complementary "Tool: Books" button "Contents"
click in complementary "Tool: Books" link "Legal notes"
see in complementary "Tool: Books" h3 "Legal notes"
url /tool=books&entry=/
shot books-reading
click in navigation "Planning" link "NPCs"
see h1 "NPCs"
see in complementary "Tool: Books" h3 "Legal notes"
reload
see in complementary "Tool: Books" h3 "Legal notes"
click in complementary "Tool: Books" link "Open in the large reader"
see h1 "Legal notes"
gone complementary "Tool: Books"
```

- **On a phone.** The tools are a dialog, and the navigation of the campaign and of the planning can still be clicked.

```steps gm on web
signin
size 375 800
click button ="Tools"
see dialog "Compendium"
click in dialog "Compendium" button "Books"
click in dialog "Books" link /Sample Reference Document/
see in dialog "Books" h3 "Rolling dice"
shot phone-books
press Escape
gone dialog "Books"
click link /^The Dimming Lamps/
see h1 "The Dimming Lamps"
click in navigation "Campaign modes" link "Plan"
click in navigation "Planning" link "NPCs"
see h1 "NPCs"
click in list "NPCs" link /^Tallow/
see h2 "Tallow"
click in navigation "Planning" link "Encounters"
see h1 "Encounters"
click in navigation "Campaign modes" link "Sessions"
see h1 "Sessions"
shot phone-navigation
size 1440 900
```

## Gotchas

- The open tool is kept on the device. Close it at the end, otherwise the next journey starts with a panel.
- The search text does not survive a reload.
- The width is kept on the device too, so the journey puts it back at the end.
