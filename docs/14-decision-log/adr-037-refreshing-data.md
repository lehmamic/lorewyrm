# ADR-037: Refreshing the data of a view

## Context

Most queries use `store-or-network` and never ask again while the app runs. Whoever was offline, or waits for a change of
someone else, saw old data until the next start. A reload of the window helps, but it loses unsaved input and the scroll
position. Live updates are a task of their own.

## Decision

`AppRelayEnvironment` (`src/packages/shared/src/relay/`) knows the queries in use, because Relay retains the query of every
mounted `useLazyLoadQuery`. `refresh()` loads them all again; no page has to do anything for it.

- **Fetch first, then invalidate and commit.** The store becomes stale in the same step in which the answers are written. When
  nothing can be loaded, nothing becomes stale, and views in the store stay usable offline.
- **The commit runs in `startTransition`.** New data can make a component load something else. The old view stays until that is there.
- **An answer with errors or without data is not written.** It would empty fields and could take away an open editor.
- **Mutations win.** When one starts during the refresh, the answers are dropped and loaded again, at most three times.
- **A single query is loaded again when a mutation finished while it ran,** at most three times in all. Relay joins the refetch after
  a mutation to the same query that is still running, so a deleted entry would stay in its list. A mutation that is still running holds
  nothing back, its refetch is a new request. When the repeated load fails, the earlier answer stays.
- **Loaded pages stay.** `useRefreshLoadedPages` replaces the first page by all loaded ones, in requests of the allowed size. When
  "Load more" adds rows during the refresh, the answers are dropped and loaded again, as after a mutation.
- **A view that failed to load is tried again.** Relay keeps the error of a query per environment object for minutes. `QueryBoundary`
  therefore gives its children a copy of the environment on the same store.
- **A view that must not start with stored data** uses `useFreshQuery` instead of the policy `network-only`. Relay asks again whenever
  the effects of a view run again, and `network-only` hides the view while it waits. In `StrictMode` React reruns the effects each time
  the view comes back, so it never stops loading. `useFreshQuery` switches to `store-or-network` once the answer is shown.
- **Forms that are always open** use `useSavedDraft`: without changes they follow the loaded values, changed input stays.

A refresh starts with the button in the header, Cmd/Ctrl+R or the app command `app.refresh`; on its own when the window comes back
after at least 60 seconds and when the connection returns. Automatic refreshes keep 30 seconds distance to the last one. An
earlier trigger is postponed, and a failed one is tried once more. Only a failed refresh by hand shows an error.

Offline means `navigator.onLine`, without polling.

The Studio sets its own menu without the role `reload`, whose shortcut would reload the window. Cmd/Ctrl+Shift+R still does.
The listener for the shortcut runs in the bubble phase, so Ctrl+R in the agent terminal stays with the shell.

## Status

Accepted

## Consequences

- A query loaded with `fetchQuery` into component state is not refreshed, unless it listens to the invalidation like the link index.
- A cache per environment has to use the store as its key, since there can be several environment objects.
- When only the server is down, `navigator.onLine` stays `true`: no notice, but an error after a refresh by hand.
- A query that has data and always answers with an error is never refreshed, and every refresh by hand reports it. One without data
  counts only when nothing else could be loaded: Relay also retains failed queries of pages that were left.
- An editor that was opened before a refresh still overwrites newer changes of others. What it sends must come from its own draft,
  never from the refreshed data.
