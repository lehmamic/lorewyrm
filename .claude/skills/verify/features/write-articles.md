# Write and publish articles

A game master writes articles in a tree. A draft or a ready article is visible to game masters only, and publishing shows it to the players.

## Sub-features

- `article-edit` changes the Markdown text of an article and keeps it.
- `article-read-wide` uses the width of the page for the text.
- `article-draft-hidden` hides drafts from players.
- `article-ready` marks an article as fully prepared, still hidden from players.
- `article-status-filter` filters the tree by status and keeps the filter in the URL.
- `article-tree-expansion` opens and closes the whole tree at once, with the mouse and the keyboard.
- `article-publish` shows the article to players, read-only.
- `article-withdraw` hides a published article again, as `Ready`.
- `article-create` adds an article to the tree.
- `article-languages` keeps one text per language, German and English, and shows each reader theirs.
- `article-language-missing` shows the other language with a hint when the reader's has no text.
- `article-language-assign` says that a text is in fact in the other language, and removes one, with undo.
- `article-language-search` finds an article by a word of the text the reader does not see.

## How to get to it (user POV)

- Campaign, `Plan`, then `Articles` in the navigation `Planning`. The overview also links `Articles`.
- Players: campaign, `Articles` in `Campaign modes`.
- The world wiki has the same editor: world, `Wiki`.
- `New article` above the tree, `New sub-article` on an article.
- Command bar (⌘P) with the name of the article, or `Go to campaign articles`, `New article`, `Edit article`, `Publish article`, `Mark article as ready`, `Hide article from players`.
- `Status` on an article: `Change status`, then `Ready`.
- `Filter by status` above the tree.
- `Expand all` and `Collapse all` above the tree, as soon as an article has a sub-article.
- `Language` above `Name` in the form of a new or an edited article, and `Language actions` beside it.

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

- **Read it on a wide screen.** The text uses the room beside the details.

```steps gm
size 1920 1080
min-width text "leads to the sea." 1000
shot wide
size 1440 900
```

- **Mark it ready** from the menu. The tree shows it.

```steps gm
click button "Change status: Draft"
click menuitemradio "Ready"
see button "Change status: Ready"
text treeitem "The wax cellar" "Ready"
shot ready
```

- **Ready stays hidden** from the player in the app, over GraphQL and over MCP.

```steps player
reload
see text "No articles yet"
gone treeitem "The wax cellar"
graphql { myCampaigns { articles { name status } } }
lacks "The wax cellar"
mcp list_campaigns
keep campaign "The Dimming Lamps" id
mcp list_articles {"campaignId":"<campaign>"}
lacks "The wax cellar"
```

- **Filter the tree.** The filter is in the URL and survives a reload. Nothing is published yet.

```steps gm
click combobox "Filter by status"
click option ="Ready"
url "status=ready"
reload
see treeitem "The wax cellar"
shot filtered
click combobox "Filter by status"
click option "Published"
see text "No article matches."
click button "Show all articles"
see treeitem "The wax cellar"
```

- **Close and open the whole tree.** The button that would do nothing is off. Closing gives the keyboard to the topmost branch, and a reload opens
  the tree again.

```steps gm
click treeitem "Tracks in the wax"
see h2 "Tracks in the wax"
disabled button "Expand all"
click button "Collapse all"
gone treeitem "Tracks in the wax"
focused treeitem "The first dark night"
disabled button "Collapse all"
see h2 "Tracks in the wax"
shot tree-collapsed
focus button "Expand all"
press "Enter"
see treeitem "Tracks in the wax"
focused button "Expand all"
disabled button "Expand all"
press "Tab"
focused button "Collapse all"
press "Space"
gone treeitem "Tracks in the wax"
focused treeitem "The first dark night"
settle
reload
see treeitem "Tracks in the wax"
disabled button "Expand all"
click treeitem "The wax cellar"
see h2 "The wax cellar"
```

- **Publish it.** The tree shows the new status.

```steps gm
click button ="Publish"
see button "Change status: Published"
text treeitem "The wax cellar" "Published"
shot published
```

- **Create an article.** Cancel creates nothing and asks first when something was typed. After `Create` the article opens
  and is in the tree.

```steps gm
click button "New article"
fill in form "New article" textbox /^Name/ "The old sluice"
click in form "New article" button "Cancel"
see alertdialog "Discard your input?"
shot leave-the-form
click button "Keep editing"
value in form "New article" textbox /^Name/ "The old sluice"
click in form "New article" button "Cancel"
click button "Discard"
gone form "New article"
gone treeitem "The old sluice"
click button "New article"
fill in form "New article" textbox /^Name/ "The old sluice"
shot new-article
click in form "New article" button "Create"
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

- **Withdraw it.** It is ready again. Publish it once more for the journeys that follow.

```steps gm
click treeitem "The wax cellar"
see button "Change status: Published"
press "ControlOrMeta+Shift+p"
type "hide article"
click option "Hide article from players"
see button "Change status: Ready"
text treeitem "The wax cellar" "Ready"
click button ="Publish"
see button "Change status: Published"
settle
```

- **Add a German text.** The form opens in English, the language of the user. A text in another language needs a name: saving from the English tab
  goes back to the German one and says so.

```steps gm
click treeitem "The old sluice"
see h2 "The old sluice"
click button ="Edit"
checked radio ="English"
click radio "Deutsch, missing"
see text "There is no German text yet. What you enter is added, the English text stays."
fill textbox "Content" "Ein Wehr aus schwarzem Holz."
click radio ="English"
click button ="Save"
checked radio "Deutsch"
see text "Enter a name."
focused textbox /^Name/
shot language-without-name
fill textbox /^Name/ "Die alte Schleuse"
checked radio ="Deutsch"
click button ="Save"
see h2 "The old sluice"
gone text "Ein Wehr aus schwarzem Holz."
reload
see h2 "The old sluice"
click button ="Publish"
see button "Change status: Published"
```

- **A word of the other language** finds it, under the name the reader sees.

```steps gm
press "ControlOrMeta+p"
see dialog "Command bar"
type "Schleuse"
see in dialog "Command bar" option /^The old sluice/
press Enter
see h2 "The old sluice"
```

- **Each reader reads their language.** The German player sees the German text, and the English one with a hint where there is no German one.

```steps player
graphql mutation { updateMyPreferences(input: { locale: "de" }) { errors { ... on Error { message } } } }
answer "\"errors\": null"
reload
click treeitem "Die alte Schleuse"
see h2 "Die alte Schleuse"
see text "Ein Wehr aus schwarzem Holz."
gone text /Nicht auf Deutsch vorhanden/
click treeitem "The wax cellar"
see h2 "The wax cellar"
see text "Nicht auf Deutsch vorhanden. Angezeigt auf Englisch."
shot language-hint-german
graphql { myCampaigns { id name articles { articleId name } } }
keep gsluice myCampaigns "The Dimming Lamps" articles "Die alte Schleuse" articleId
graphql { node(id: "<gsluice>") { ... on Article { texts { name } } } }
answer /"texts":\s*\[\]/
graphql mutation { updateMyPreferences(input: { locale: "en" }) { errors { ... on Error { message } } } }
reload
see h2 "The wax cellar"
gone text /Not available in/
click treeitem "The old sluice"
see h2 "The old sluice"
gone text "Ein Wehr aus schwarzem Holz."
gone text /Not available in/
```

- **A German article** created in the form. The English reader gets the hint. `This text is English` moves the text over.

```steps gm
click button "New article"
click in form "New article" radio "Deutsch, missing"
fill in form "New article" textbox /^Name/ "Der Salzspeicher"
click in form "New article" button "Create"
see h2 "Der Salzspeicher"
see text "Not available in English. Shown in German."
shot language-hint-english
click button ="Edit"
checked radio "English, missing"
click radio ="Deutsch"
click button "Language actions"
click menuitem "This text is English"
checked radio ="English"
see radio "Deutsch, missing"
click button ="Save"
see h2 "Der Salzspeicher"
gone text /Not available in/
reload
see h2 "Der Salzspeicher"
gone text /Not available in/
```

- **Remove a text.** It is gone only after saving, and `Undo` brings it back before.

```steps gm
click button ="Edit"
click radio "Deutsch, missing"
fill textbox /^Name/ "Das Salzlager"
click button ="Save"
see h2 "Der Salzspeicher"
click button ="Edit"
click radio ="Deutsch"
click button "Language actions"
click menuitem "Remove the German text"
see text ="German text removed"
see text "The German text is removed when you save."
click button ="Undo"
value textbox /^Name/ "Das Salzlager"
click button "Language actions"
click menuitem "Remove the German text"
shot language-removed
click button ="Save"
see h2 "Der Salzspeicher"
mcp list_campaigns
keep campaign "The Dimming Lamps" id
mcp list_articles {"campaignId":"<campaign>"}
keep store "Der Salzspeicher" id
keep sluice "The old sluice" id
mcp get_article {"articleId":"<store>"}
answer /"languages":\s*\[\s*"en"\s*\]/
mcp get_article {"articleId":"<sluice>","language":"de"}
answer "Die alte Schleuse"
answer "Ein Wehr aus schwarzem Holz."
mcp set_article_status {"articleId":"<sluice>","status":"Ready"}
```

## Gotchas

- An article about a person keeps its secret part after publishing, and players find it under `NPCs`: see `manage-npcs.md`.
- Not driven: `Mark article as ready` in the command bar, `Delete` with `Undo`, aliases and the order in the tree.
- The language blocks set the language of `player` over GraphQL and set it back. When they stop in between, launch again.
- A language without a text is called `Deutsch, missing` or `English, missing`.
- `fill` replaces the whole text of the editor.
- A treeitem contains its children in its accessible text. Use an article without children for `text treeitem`.
- The import never publishes. After the launch every article of the campaign is a draft. In the wiki of the world `Glossary` is `Outdated` and
  `Lantern Order` a `Stub`.
- Without a search the command bar lists only what comes next and what was used last, so type the name of a status command.
