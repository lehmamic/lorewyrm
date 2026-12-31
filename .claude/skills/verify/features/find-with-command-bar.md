# Find and do things with the command bar

From any page except a print view a person finds an entry or runs an action with the keyboard, and copies a link to the page they are on.

## Sub-features

- `bar-find-article` opens an article by its name, also by its name in the other language.
- `bar-find-compendium` shows an entry beside the page.
- `bar-count` says in the heading of a group how many hits there are when it shows only some.
- `bar-run-action` runs an action, also one that asks for a text.
- `bar-pick` asks an action that ends in `…` for its choice in the same bar. `Back to the search` or Escape leads back.
- `bar-section` jumps to a heading of the page.
- `bar-message` shows a text as a notice with `Show message`, which an agent can use too. Not driven.
- `bar-recent` offers the next session and what was used last.
- `copy-link` copies the address of the page.

## How to get to it (user POV)

- ⌘P or Ctrl P, or the button `Search and commands`.
- ⌘⇧P opens it with `>`. `#` is the compendium, `@` worlds, characters and the content of the campaign, `!` sessions.
- Copy link: the command, and in the Studio also a button in the header.

## Driving it with verify.ts

Preconditions: a fresh launch.

- **Find an article.**

```steps gm
signin
click link /^The Dimming Lamps/
see h1 "The Dimming Lamps"
press "ControlOrMeta+p"
see dialog "Command bar"
type "The wax cellar"
see in dialog "Command bar" option /^The wax cellar/
press Enter
gone dialog "Command bar"
see h2 "The wax cellar"
```

- **Find it by its German name.** It is shown under the name in the language of the person.

```steps gm
mcp list_campaigns
keep campaign "The Dimming Lamps" id
mcp create_article {"campaignId":"<campaign>","name":"The lamp store","category":"Building"}
keep store id
mcp update_article {"articleId":"<store>","name":"Das Lampenlager","category":"Building","language":"de"}
press "ControlOrMeta+p"
see dialog "Command bar"
type "Lampenlager"
see in dialog "Command bar" option /^The lamp store/
press Enter
see h2 "The lamp store"
```

- **Find an entry of the compendium.** The page stays.

```steps gm
press "ControlOrMeta+p"
see dialog "Command bar"
type "#ember"
see in dialog "Command bar" option /^Ember Dart/
press Enter
see in complementary "Tool: Details" h2 "Ember Dart"
text complementary "Tool: Details" "You hurl a mote of fire"
click in complementary "Tool: Details" button ="Close"
gone complementary "Tool: Details"
```

- **More hits than shown.** The heading of the group and the status say so.

```steps gm
press "ControlOrMeta+p"
see dialog "Command bar"
type "#dragon"
see in dialog "Command bar" group /^Compendium · 5 of \d+$/
text in dialog "Command bar" status "results shown"
shot more-hits
press Escape
gone dialog "Command bar"
```

- **Run an action.** It opens the form of a new article, which is stored on `Create`.

```steps gm
press "ControlOrMeta+Shift+p"
value in dialog "Command bar" combobox ">"
type "new article"
see option ="New article"
press Enter
fill in form "New article" textbox /^Name/ "The fog bell"
click in form "New article" button "Create"
see h2 "The fog bell"
shot created-by-command
graphql { myCampaigns { name articles { name status } } }
answer "The fog bell"
```

- **After a reload** the last things are offered, and the link is copied.

```steps gm
reload
see h2 "The fog bell"
click button "Search and commands"
see in dialog "Command bar" option /^The wax cellar/
press Escape
gone dialog "Command bar"
press "ControlOrMeta+Shift+p"
type "copy link"
see option "Copy link"
press Enter
see text ="Link copied"
```

- **The button** exists only in the Studio.

```steps gm on studio
signin
click button "Copy link"
see text ="Link copied"
console
```

## Gotchas

- The bar is a list of what this page allows: `New article` is there only inside a campaign or world that the person may edit.
- The entries of the compendium are searched from two letters on. Its books are listed from `#` on.
- What was used last is kept on the device, per person. Actions that ask for a text are not.
- `="Link copied"` needs the `=`, because the message is also announced to screen readers.
