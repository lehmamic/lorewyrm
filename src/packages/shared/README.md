# @lorewyrm/shared

Pages, domain components and the app frame that the web app and the Studio share: routing, Relay, Lingui, the app
shell and the settings. The apps (`src/web`, `src/studio/src/renderer`) render `AppRoot` and add only what is theirs.

```tsx
<AppRoot
  title="Lorewyrm"
  session={session}
  fetchGraphQL={fetchGraphQL}
  createRouter={(routes) => createBrowserRouter(routes)}
  settingsExtensions={[agentSettingsExtension]}
  loadMessages={loadStudioMessages}
/>
```

`AppRoot` provides theme, locale and toasts, shows the sign-in page while signed out and, once signed in, the Relay
environment, the session (`useSession`) and the router with the app shell.

## Routes

`createAppRoutes` in `src/routing/` holds the route tree: `/` Dashboard, `/campaigns`, `/worlds`,
`/settings/:section` and a not-found page. A route sets the context bar through its `handle`
(`{ context: ContextKind.Campaign }`). Paths live in `AppPath`.

Every route below `/campaigns/:campaignId` renders inside `CampaignThemeScope`, which applies the accent and heading font
of the campaign's rule plugin to the page. Background and surfaces are the same as everywhere else. Header, context bar, the campaign list and everything else stay neutral.

## Rule system UI

- `character-sheet/` renders the `sheet` of any plugin pack from the design system widgets.
- `workflows/` renders any plugin `workflow` (creation, level up, rest) and saves the draft while the user types.
- `RulesBoundary` loads the rule plugin of a campaign or character and hands over its pack and plugin id.

## Data

Queries and fragments use Relay against `src/schema.graphql`. Artifacts are generated into `__generated__/` next to
the component by `npm run relay` (root `relay.config.json`, project `shared`; `web` and `studio` build on it).
`QueryBoundary` wraps a query component with a loading and an error fallback.

## Texts

All visible texts go through Lingui macros. English is the source, German lives in `src/locales/de.po`
(`npm run lingui:extract` updates it). The Studio has its own catalog for its texts and passes it as
`loadMessages`. The language is chosen per device (`dm-tool-locale`), defaulting to the browser language.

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
