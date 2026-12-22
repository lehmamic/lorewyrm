# ADR-037: Tool panel beside the page

## Context

A click on a linked name opened a modal sheet that blocked the page. A game master wants to read an entry and go on working,
and more helpers are planned (dice, live notes) that need the same place.

## Decision

The app shell has a tool panel on the right and an icon rail at its edge, in the web app and in the Studio. The code is in
`src/packages/shared/src/side-tools/`, the layout parts (`ToolRail`, `ToolPanel`, `AppShellAside`) in the design system.

- **Registry.** A tool is one `SideTool`: id, icon, title, content and an optional `isAvailable(view)`. `coreSideTools` holds
  Compendium and Details; an app adds its own with the option `sideTools` of `createAppRoutes`. Each tool gets a rail
  button and an app command.
- **Not modal.** From 1024 px the panel is docked: the page gets narrower and stays usable. Below, it lies over the page
  without a scrim. On a phone there is no rail; a button in the header opens a modal sheet from below.
- **State.** `tool` and `entry` are in the URL (see [ADR-032](adr-032-view-state-in-the-url.md)). The provider keeps the wanted
  view and writes it to the URL. Docked, the panel goes along to other pages; another campaign or world drops its entry.
  Width and open tool are stored on the device.
- **History.** Every tool has its own Back and Forward, at most 50 entries. The Back of the browser works as well.
- **Focus.** Opened by a person, the panel takes the focus and gives it back when it closes. Opened by the agent, the focus
  stays. Escape closes it only from the inside.

## Status

Accepted

## Consequences

- `EntryPeekProvider` is gone. The contents (`*-peek.tsx`) stay and render in the tools.
- A click on a link in the Compendium tool stays in this tool, everywhere else it opens Details.
- The container `main` can be narrow on a wide screen. Pages must use `mainArea`, not `viewport`
  ([ADR-030](adr-030-layout-breakpoints-and-container-queries.md)).
- The character pages publish their campaign and rule entries to Details (`details-scope.tsx`), since the panel is outside of
  the page.
- The rail takes 48 px from `main` from 640 px on, so `WorkspaceLayout` stacks below 720 px instead of 760 px. A tablet in portrait
  keeps list and detail side by side.
- In the Studio between 1024 and 1440 px the panel lies over the page when the agent is open too.
