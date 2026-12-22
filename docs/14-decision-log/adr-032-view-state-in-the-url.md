# ADR-032: View state in the URL

## Context

Some screens kept search, filters and tabs in the URL, others in component state. A view could not be sent as a link, Back
left the page instead of undoing a filter, and every screen had its own rules for parameters.

## Decision

The path names the page and the entity. What the user chose to see on it lives in query parameters, through the hook
`useUrlState(schema)` in `src/packages/shared/src/routing/url-state/`.

- **In the URL:** tab, search, filters, loaded pages and the selected detail. **Not in the URL:** open dialogs and menus,
  accordions, scroll position, panel sizes, input that is not saved.
- **Names:** `q`, `tab`, `page`, and filters by their own name (`type`, `f.<facet>`, `people`, `system`, `encounter`,
  `transition`, `lang`, `agent`, `parent`, `scene`, `session`, `played`). `tool` and `entry` belong to the tool panel.
  A list is grouped by `group`. A filter by something an item may not have takes `none` for the items without it.
  `sort` is reserved; no screen sorts yet.
- **Defaults are omitted.** Unknown and invalid values are ignored and the default applies. A value that only loaded data
  can confirm is read as text and checked by the screen. The URL is never cleaned up by itself.
- **History:** a change of tab, filter or selection pushes an entry. Typing (after 250 ms) and "Load more" replace it.
  Tabs bound to the URL use `activationMode="manual"`: Radix otherwise selects a tab as soon as it gets the focus, which undoes Back.
- **`page` is the number of loaded pages**, since the lists load more on a cursor. Opening `page=3` loads what is missing.
  Every other change on the screen drops `page`.
- **The tool panel** ([ADR-038](adr-038-tool-panel.md)) is the only view state that goes along to other pages. Opening and closing
  push an entry; carrying it along replaces the entry, and changes of the panel keep `page`.
  Only `tool` and `entry` are in the URL. Search and filters inside a tool stay in component state, since `q`, `type` and the
  like belong to the page beside it.
- **Links that open a dialog** (`new=1`, `writeLog=1`) work once: the parameter is taken out of the URL as soon as the dialog
  is open.
- **Copy link** is the app command `page.copyLink` and a button in the header of the Studio, which has no address bar. The
  Studio hands the path to `main`, and `main` puts the address of the web app in front of it.

## Status

Accepted

## Consequences

- ESLint forbids `useSearchParams`.
- A change that comes after the page was left is dropped, so a late search does not land on the next page. For this the hook
  reads the location of the router, which React Router exports only as `UNSAFE_DataRouterContext`.
- `main` accepts every path of the app for the clipboard, but only when it stays on the origin of the web app.
- Embedded components, such as the character sheet in the side panel, keep their tab in component state: the page
  below owns the URL.
- Links to screens that only the Studio has, such as the agent settings, open the profile settings in the web app.
