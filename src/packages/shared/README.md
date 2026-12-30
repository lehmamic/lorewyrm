# @lorewyrm/shared

Pages, domain components and the app frame that the web app and the Studio share: routing, Relay, Lingui, the app
shell and the settings. The apps (`src/web`, `src/studio/src/renderer`) render `AppRoot` and add only what is theirs.

```tsx
<AppRoot
  title="Lorewyrm"
  session={session}
  fetchGraphQL={fetchGraphQL}
  createRouter={(routes) => createBrowserRouter(routes)}
  createPluginHost={createWorkerPluginHost}
  platform={platform}
  settingsExtensions={[agentSettingsExtension]}
  imageGenerator={StudioImageGenerator}
  appCatalogs={studioCatalogs}
/>
```

`AppRoot` provides theme, locale and toasts, shows the sign-in page while signed out and, once signed in, the Relay
environment, the session (`useSession`) and the router with the app shell.

## Routes

`createAppRoutes` in `src/routing/` holds the route tree of both apps. A route sets the context bar through its `handle`
(`{ context: ContextKind.Campaign }`). Paths live in `AppPath`.

## Rule system UI

- `character-sheet/` renders the `sheet` of any plugin pack from the design system widgets.
- `character-sheet/header/` draws the head of a sheet: `SheetHead` takes a layout, the parts of the app and the sections. A page hands its parts
  over with `HeadContext`; without it the head has no name, avatar or status.
- `features/` holds the model of features and their choices and the views of it (`FeatureRow`, `ChosenPicks`, `ChangePencil`), which know
  nothing of the sheet. `character-sheet/features/` shows them for a field whose entries have groups.
- `details/` holds the personal details of a character: a text field of the creation with a `section` can be changed on the sheet.
  `detailGroups` is the only reader of that `section`, for sheet and creation. `EditableText` edits one text in place and knows neither details
  nor plugin. Who may change them comes from `DetailsEditingProvider`; without it a sheet is a reader, so only `characters/detail-changes.tsx`,
  which holds the unsaved texts above the tabs, offers to change anything. Print reads nothing of this.
- `details/use-text-drafts.ts` holds the texts that are open in an editor: draft, saving, focus and unsaved input. Details and notes use it.
- `character-sheet/notes.ts` alone says which text a field of the widget `notes` shows, and how long it may be. `sheet-notes.ts` turns the sheet of
  the plugin into the one a viewer sees: texts that no field names are added, and a reader gets no empty field. The drafts live in `CharacterSheet`,
  and `SheetPlayProvider` says who may change them.
- `character-sheet/inventory-rows.ts` alone turns stored items into the rows of the inventory, and a change of a row into a patch. The widget and
  the print read it. `compendium/entry-details-table.tsx` shows rows with the details of their entries and knows no inventory.
- `play.inventoryOrder` is the order of the player. `shownItems` sorts by it, `inventoryPatches` keeps it through every change and its undo.
- `play.crafting` holds the running crafting work, each with a snapshot of its recipe. `character-sheet/crafting/crafting-patches.ts` builds every
  change of it and its undo.
- `play.holding` holds what the character owns with facilities and turns. `character-sheet/holding/holding-patches.ts` builds every change of it and
  its undo, `holding-state.ts` alone reads what is due and who is connected. The terms come from the hook `holding` of the plugin, the sheet of the
  app puts them into a tab of its own, or under a sheet without tabs. `purse-patches.ts` pays for both crafting and holdings.
  `inventory-unpack.ts` alone turns a pack into its parts.
- A state of an item (`itemState` of the plugin) marks a copy like being equipped does. `character-sheet/item-states.ts` alone says why it cannot
  be switched on, for the group and for the undo of a removal. `ItemStateRow` is one line of that group and knows no inventory.
- `workflows/` renders any plugin `workflow` (creation, level up, rest) and saves the draft while the user types.
- `RulesBoundary` loads the rule plugin of a campaign or character and hands over its pack and plugin id.

## Actions and rolls

The `actions` widget decides with `placeOf` (`character-sheet/actions.ts`) where an action stands: attacks in a table,
actions everybody has and that have nothing to roll or use in one line per group, everything else as a row with its text.
The table is stacked by the width of its own area (container query), not by the window, and keeps its semantics
through explicit roles.

A field `entries` with `table` shows each group of its entries as such a table (`entry-table.ts`,
`widgets/entry-table-widget.tsx`), with the uses of the group beside its heading. `widgets/entry-columns.ts` gives
all these tables the same column widths, so that they line up. A resource shown there is missing
in the resource lists of the sheet. The filters of the sheet stay in the address: `actions` for the actions,
`features` for the features, `entries` for the tables and `section` for the details.

`rolls/` holds what every roll of the app shares. `rollableDice` says whether a described roll can be thrown by the app
itself, `useShowRoll` rolls it and shows every die in a toast that the next roll replaces, `RollButton` and
`RollOutcomeText` are the button and the result. A roll asks no server and is not stored. Show dice with
`localizeDice` (1W20 in German).

`DescribedRoll` is the button of one described roll, used by the actions, the ability block and the cards. Which roll
belongs to a value comes only from `roll` and `rolls` of the sheet field. `valueRoll` (`character-sheet/value-roll.ts`)
decides where the button stands: in the place of the number when the modifier of the roll is that number, beside it
otherwise, so that a number never disappears behind another one. A `stat` with a modifier of its own always keeps its
score, and the button takes the place of that modifier when it is the same number.

## Plugin displays

The app always looks like Lorewyrm. Only a display of a rule plugin takes its theme: sheet, workflow, stat block, compendium entry and the prints of
them. Each display component brings its own `PluginDisplay` from `plugin-display/`, so a caller cannot forget it, and gets the theme as data
(`pack.theme`, or `CompendiumEntry.theme` through `parseTheme`). A theme that fails the contrast check is ignored as a whole.

- `Panel` (default) paints surface and frame when the theme sets a surface or a border, `Bare` only sets the tokens for content that paints itself,
  `Print` always takes the light colors. A display inside a display never paints a second frame.
- Put an action of the app inside a display, such as "Edit" or "Next", into `AppThemeScope`. Wrap only the control: plain text stays on the colors of
  the plugin, whose contrast on its surface is checked.

A new display of plugin content goes through `PluginDisplay`. ESLint refuses `ThemeScope` anywhere else.

## Automatic links

Texts link the names of articles, characters, stat blocks and compendium entries by themselves. `src/links/` decides
which, for Markdown (`MarkdownText`) and plain text (`PluginText`) with the same function.

### Rules

- A name or alias has at least four letters and is found as a whole word with its case, also with the ending `s`, `es`,
  `e`, `en` or `n`. This counts for the names and aliases in every language, whatever the language of the text or of the
  reader. The text stays as it is written, the popover and the page show the language of the reader. NPCs and characters are also found by a first name of more than four letters that does not start
  with `Der`.
- A compendium entry can have `wordForms` (inflections, compounds), which link like the name. They are looked up after all
  names, aliases and first names of its language, so a word form never takes a text that another target is called, also not
  with an ending.
- When names of two languages lead to different entries, the language of the text wins, if it is known, then that of the
  reader, then the order below. A name of another language never takes a word that is a name with an ending in the language
  of the text. Articles, compendium entries and sections of a book know their language: pass it to `MarkdownText` or
  `PluginText` as `language`. Session logs, notes and texts of a character have none. A name without a language, as of a
  character or an own stat block, counts in every one, and so does that of an article with a text in one language only.
- The words of `link-stop-words.ts` never link, also not as a word form. Every language has its own list, and the lists of
  the name and of the text count, for a text without a known language that of the reader. `falseFriends` are words that only
  stop a name of another language: the German `Sage` is no `Sage`, but an NPC called so still links.
- A compendium entry can have `listForms`, short names that only count in a list of terms: `PluginText` with `isTermList`,
  such as the properties of an action, the notes of an attack, the subtitle of an option or a fact of flags.
  A fact in a description, a facet or a described option is one too when the view of its type has a fact of flags with that name (`useMarkTermLists`). The list is split at commas and `·` outside of
  parentheses. An item without its trailing parentheses that equals a list form links that term, also a stop word or a
  short one, and wins over an entry with this name. The rest is read as running text.
- The forms come from the rule plugin or content pack, per language and without a fallback to another one: a text takes
  those of its own language, or of the reader. A closed book gives none, and no name in any language. The app knows no forms of its own.
- At one place the longest name or form wins. When several targets have the same name, the order is NPC, character, world
  article, campaign article, own stat block, rule entry, item, creature, then the id.
- In a stat block the subtitle and the facts link compendium entries too, not only its sections.
- Only the first mention in a text links. A link written by hand counts as a mention. A text never links its own subject.
- Markdown headings, links, code, images, HTML and bold text in a quote stay as they are.

### Scopes

`LinkScope` says what a text may link to. The nearest one wins.

| Scope        | Links                                          | Where                                                                             |
| ------------ | ---------------------------------------------- | --------------------------------------------------------------------------------- |
| `campaign`   | everything of the campaign                     | pages of a campaign                                                               |
| `world`      | articles of the world, not those of a campaign | pages of a world                                                                  |
| `compendium` | compendium entries only                        | texts of a plugin, and everything of a character outside the campaign of the page |
| `none`       | nothing                                        | everywhere else                                                                   |

### Character sheet and creation

`CharacterLinkIndex` sits inside the rules scope of a character (`CharacterRulesScope`, `CharacterPeek`). It loads
`compendiumLinkTargets` for the system, campaign, books and language of this character, so sheet, creation, level up
and the change of a choice link the same. The books follow the owner (`BookScope` in `compendium/book-scope.ts`):

- own character without a campaign: the free rules and the books assigned to the user,
- own character in a campaign: the books of the campaign, then the own ones,
- character of someone else in a campaign: only the books of the campaign, also for an administrator.

Without a campaign the scope is `compendium`. A written `ref:` link still resolves, and a click opens the details.
The server decides what is open: a name of a closed book is not in the list. Until the list is there, or when it cannot
be loaded, texts stay plain. Entries that only the plugin brings join the list once it is there. They are asked for
through `RuleEntries` first, so an entry the compendium knows as closed is not linked.

### Which component

| You show                                    | Use                                                                               |
| ------------------------------------------- | --------------------------------------------------------------------------------- |
| a name whose entry id you know              | `EntryName`, with `as="label"` inside the label of an option, a heading or a tile |
| a plain text of a plugin                    | `PluginText`, which never reads it as Markdown                                    |
| a plain text of a plugin with several lines | `PluginLines`, which links a name once in all of them                             |
| a text made of both                         | `TextParts` with `TextPart[]`                                                     |
| the Markdown of an article or a plugin      | `MarkdownText`                                                                    |
| a link to a target you know                 | `EntryRefLink`                                                                    |

The card shows the description or the facets of an entry. For an open entry with neither, `OpenEntryWithoutText` shows
what `describeOptions` of the plugin of the character says about it: in the card, in the details and in the features of
a chosen entry. On touch there is no card, so never put something into the card alone.

Text a player typed is not linked. Never link a name whose id you know through the text: several types share names, and
short names are never found in text. A dialog that shows such names wraps its content in `DialogDetails`, or the
details open behind it. Outside the app, in prints and in `lorewyrm plugin preview`, `EntryName` and `PluginText` show
plain text and load nothing.

## Loot

`loot/` holds the loot of an NPC and of a combatant. An item is a compendium entry with a `count`, or a free text.

- Confirming a typed text links it when `createLootMatcher` finds the whole text as a name of a loot entry: the types of the
  rule plugin, any language, any case, with an amount in front (`3 Speere`, `3x Spear`). It guesses nothing.
- Without a text the list shows every loot entry, and Enter adds nothing until a row was chosen with the arrow keys or the mouse.
- Several entries with the name are asked about. Saved texts are never linked afterwards. `Unlink` turns a link into its text.
- `carriers` is how many of a row have the item, `count` how many of the entry each of them has.

## Data

Queries and fragments use Relay against `src/schema.graphql`. Artifacts are generated into `__generated__/` next to
the component by `npm run relay` (root `relay.config.json`, project `shared`; `web` and `studio` build on it).
`QueryBoundary` wraps a query component with a loading and an error fallback.

## Texts

All visible texts go through Lingui macros. English is the source, German lives in `src/locales/de.po`
(`npm run lingui:extract` updates it). The Studio has its own catalog for its texts and passes it as
`appCatalogs`. Both languages are part of the app, so a switch needs no connection and cannot fail. The language is
saved for the account and on the device. Without a choice it follows the browser.

## Commands

`src/app-commands/` is the registry of everything the app can do. The command bar (⌘P, Ctrl P on Windows and Linux) only
reads it. Register a memoized list from a component inside the shell:

```tsx
const commands = useMemo(
  (): AppCommand[] => [
    {
      id: 'session.open',
      title: t`Open session`,
      section: AppCommandSection.GoTo,
      effect: AppCommandEffect.Show,
      parameters: {
        type: 'object',
        properties: { sessionId: { type: 'string', title: t`Session` } },
        required: ['sessionId'],
      },
      isAvailable: true,
      run: ({ sessionId }) => navigate(sessionPath(sessionId)),
      search: {
        kind: AppCommandSearchKind.List,
        group: AppCommandGroup.Sessions,
        load: loadSessions,
        next: loadNextSession,
      },
    },
  ],
  [navigate, t],
);
useRegisterAppCommands(commands);
```

- No required parameter: the bar runs the command. With `search`: the bar shows its hits and offers it as a list to pick
  from. One required text parameter without `search`: the bar asks for the text.
- `List` loads all hits when the bar opens and the bar filters them; `Query` asks the source for every text.
- `effect` says what the command does: `Show` changes only the interface (a form that opens counts as `Show`), `Play` moves
  the position in a running session, `Change` writes data. The agent of the Studio gets no `Change` command, so a wrong
  `Show` lets it write.
- `run` gets the origin as second argument. For `AppCommandOrigin.Agent` a command must not take the focus.
- `createAppSteering` (`src/app-steering/`) lists, searches and runs the commands for an assistant. An editor announces
  unsaved changes with `useAnnounceUnsavedInput(isDirty)`, then the assistant cannot leave the page. A form that stays open
  after saving uses `useAnnounceUnsavedDraft(draft)` and calls the returned function when the save succeeded.
- Commands of one app come in through `shellExtension` of `AppRoot`.

## New entries

"New" opens a form at `<list>/new` and creates nothing. `newEntryPath` (`src/new-entry/`) builds the address with what the
form starts with. `NewEntryForm` around the form asks before unsaved input is lost, from everything that is announced with
`useAnnounceUnsavedInput` inside it. After the mutation `useOpenCreatedEntry` replaces the form with the new entry.

## Deleting

Deletes have no confirmation dialog. Delete at once and offer undo:

```tsx
const showUndoToast = useUndoToast();

function remove(monster: Monster) {
  deleteMonster(monster.id);
  showUndoToast({ title: t`${monster.name} deleted`, onUndo: () => restoreMonster(monster) });
}
```

The toast stays 10 seconds. `onUndo` runs only when Undo is clicked, never on dismiss or timeout.

## Tests

`npm test --workspace=@lorewyrm/shared` (Vitest, Testing Library, axe). `src/test/render-app.tsx` renders the routes
with all providers, a memory router and a Relay environment with a mocked fetch.
