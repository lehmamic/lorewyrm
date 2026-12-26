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
  loadMessages={loadStudioMessages}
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
- `workflows/` renders any plugin `workflow` (creation, level up, rest) and saves the draft while the user types.
- `RulesBoundary` loads the rule plugin of a campaign or character and hands over its pack and plugin id.

## Plugin displays

The app always looks like Lorewyrm. Only a display of a rule plugin takes its theme: sheet, workflow, stat block, compendium entry and the prints of
them. Each display component brings its own `PluginDisplay` from `plugin-display/`, so a caller cannot forget it, and gets the theme as data
(`pack.theme`, or `CompendiumEntry.theme` through `parseTheme`). A theme that fails the contrast check is ignored as a whole.

- `Panel` (default) paints surface and frame when the theme sets a surface or a border, `Bare` only sets the tokens for content that paints itself,
  `Print` always takes the light colors. A display inside a display never paints a second frame.
- Put an action of the app inside a display, such as "Edit" or "Next", into `AppThemeScope`. Wrap only the control: plain text stays on the colors of
  the plugin, whose contrast on its surface is checked.

A new display of plugin content goes through `PluginDisplay`. ESLint refuses `ThemeScope` anywhere else.

## Data

Queries and fragments use Relay against `src/schema.graphql`. Artifacts are generated into `__generated__/` next to
the component by `npm run relay` (root `relay.config.json`, project `shared`; `web` and `studio` build on it).
`QueryBoundary` wraps a query component with a loading and an error fallback.

## Texts

All visible texts go through Lingui macros. English is the source, German lives in `src/locales/de.po`
(`npm run lingui:extract` updates it). The Studio has its own catalog for its texts and passes it as
`loadMessages`. The language is saved for the account and on the device. Without a choice it follows the browser.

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
      search: { kind: AppCommandSearchKind.List, group: AppCommandGroup.Sessions, load: loadSessions, next: loadNextSession },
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
