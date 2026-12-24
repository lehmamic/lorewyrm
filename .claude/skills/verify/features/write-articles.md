# Write and publish articles

A game master writes articles in a tree. A draft is visible to game masters only, and publishing shows it to the players.

## Sub-features

- `article-edit` changes the Markdown text of an article and keeps it.
- `article-draft-hidden` hides drafts from players.
- `article-publish` shows the article to players, read-only.
- `article-create` adds an article to the tree.

## How to get to it (user POV)

- Campaign, `Plan`, then `Articles` in the navigation `Planning`. The overview also links `Articles`.
- Players: campaign, `Articles` in `Campaign modes`.
- The world wiki has the same editor: world, `Wiki`.
- `New sub-article` on an article.
- Command bar (⌘P) with the name of the article, or `New article`, `Edit article`, `Publish article`, `Hide article from players`.

## Driving it with verify.ts

Preconditions: `journey invite-players` has passed on this launch, so `player` is a member. `The wax cellar` is a draft.

- **A draft is hidden.** The player has no such article.

```steps player
signin
click link /^The Dimming Lamps/
see h1 "The Dimming Lamps"
click in navigation "Campaign modes" link "Articles"
see h1 "Articles"
see text "No articles yet"
gone treeitem "The wax cellar"
shot player-before
```

- **Edit the text.** The article shows the new text after saving and after a reload.

```steps gm
goto /
click link /^The Dimming Lamps/
see h1 "The Dimming Lamps"
click in navigation "Campaign modes" link "Plan"
click in navigation "Planning" link "Articles"
see h1 "Articles"
click treeitem "The wax cellar"
see h2 "The wax cellar"
click button ="Edit"
fill textbox "Content" "Shelves of wax. A **hatch** leads to the sea."
click button ="Save"
see h2 "The wax cellar"
see text "leads to the sea."
reload
see text "leads to the sea."
```

- **Publish it.** The tree shows the new status.

```steps gm
click button ="Publish"
see button "Change status: Published"
text treeitem "The wax cellar" "Published"
shot published
```

- **Create an article.** It opens and is in the tree.

```steps gm
click button "New article"
fill in dialog "New article" textbox /^Name/ "The old sluice"
click in dialog "New article" button "Create article"
see h2 "The old sluice"
see treeitem "The old sluice"
```

- **Proof.** The player now reads the published article in every width, cannot edit it, and still sees no draft.

```steps player
reload
click treeitem "The wax cellar"
see h2 "The wax cellar"
see text "leads to the sea."
gone button ="Edit"
gone treeitem "The old sluice"
shot player-after
graphql { myCampaigns { id name articles { articleId name } } }
keep gid myCampaigns "The Dimming Lamps" id
keep cellar myCampaigns "The Dimming Lamps" articles "The wax cellar" articleId
page /campaigns/<gid>/articles/<cellar>
```

- **Stored.** The API and MCP give the player the published article only.

```steps player
graphql { myCampaigns { articles { name status } } }
answer "The wax cellar"
lacks "The old sluice"
mcp list_campaigns
keep campaign "The Dimming Lamps" id
mcp list_articles {"campaignId":"<campaign>"}
answer "The wax cellar"
lacks "The old sluice"
```

## Gotchas

- An article about a person keeps its secret part after publishing, and players find it under `NPCs`: see `manage-npcs.md`.
- Not driven: taking an article back, `Delete` with `Undo`, aliases and the order in the tree.
- `fill` replaces the whole text of the editor.
- A treeitem contains its children in its accessible text. Use an article without children for `text treeitem`.
- The import never publishes. After the launch every article is a draft.
