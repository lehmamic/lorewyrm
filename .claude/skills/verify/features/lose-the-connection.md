# Lose the connection

A person whose connection drops keeps reading what was loaded, is told that it may be outdated, and gets the newest data by itself once the
connection is back. The web app also starts without a connection and says that it is offline.

## Sub-features

- `offline-notice` says that the data may be outdated, and keeps the page as it is.
- `online-again` removes the notice and fetches what changed meanwhile, without a reload.
- `offline-start` opens the web app without a connection: it comes from the cache of the browser, says "Offline" and goes on by itself or with `Try again`.

## How to get to it (user POV)

- Nothing to open: it happens when the network drops, such as on a train or when the computer wakes up.

## Driving it with verify.ts

Preconditions: none. `offline` cuts only the connection of the window. `mcp` goes on reaching the server, like somebody else would.

- **Something to read,** with a search in the panel that a reload would lose.

```steps gm
signin
click link /^The Dimming Lamps/
see h1 "The Dimming Lamps"
click in navigation "Campaign modes" link "Plan"
click in navigation "Planning" link "Articles"
see treeitem "The wax cellar"
click in navigation "Tools" button "Compendium"
fill in complementary "Tool: Compendium" searchbox "Search the compendium" "ember"
see in complementary "Tool: Compendium" button /Ember Dart/
gone in complementary "Tool: Compendium" button /Frost Veil/
settle
gone text "Offline – data may be outdated"
mcp list_campaigns
keep campaign "The Dimming Lamps" id
```

- **Cut it.** The notice appears, the old data stays and somebody else writes an article that the window does not learn about.

```steps gm
offline
see text "Offline – data may be outdated"
mcp create_article {"campaignId":"<campaign>","name":"The drowned lantern","category":"Item"}
see treeitem "The wax cellar"
gone treeitem "The drowned lantern"
shot offline
```

- **Give it back.** The notice goes and the article appears. The search is still there, so the page was not loaded again.

```steps gm
online
gone text "Offline – data may be outdated"
see treeitem "The drowned lantern"
see treeitem "The wax cellar"
value in complementary "Tool: Compendium" searchbox "Search the compendium" "ember"
shot online-again
click in navigation "Tools" button "Compendium"
gone complementary "Tool: Compendium"
```

- **Start again without it,** on web only. The app says so in its own page, and the same address comes back with the connection.

```steps gm
offline
reload
see h1 "Offline"
see text "Lorewyrm goes on by itself once the connection is back."
shot offline-start
expect-error "ERR_INTERNET_DISCONNECTED"
online
see treeitem "The wax cellar"
see treeitem "The drowned lantern"
shot started-again
```

## Gotchas

- `offline` lasts until `online`, a failed step or a drive of another feature.
- `settle` before `offline`: a request that is still under way fails and shows as an error of the page.
- A `reload` while offline shows the "Offline" page on web. The Studio keeps its window and logs an error for each thing it cannot
  fetch, so do not reload there.
- In the Studio the window gets the offline state of the browser and the main process rejects its requests to the server.
- Not driven: losing the connection while a save is under way. `rule-plugin-aborts` drives creating and finishing a character without one. The
  button `Refresh` being off while offline is tested in `refresh-provider.test.tsx`.
