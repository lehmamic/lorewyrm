# ADR-030: Layout, breakpoints and container queries

## Context

Pages were limited to 900 px and aligned left, so large screens showed half a page. Eight different widths were spread over
the media queries. In the Studio the agent panel takes up to 900 px from the main area, but pages asked for the width of
the window and laid out for space they did not have.

## Decision

The design system owns the layout: `AppShell`, `ContentArea`, `WorkspaceLayout`, `DocumentLayout` and the breakpoints.

- **Four ranges.** Phone below 640 px, tablet below 1024 px, laptop below 1440 px, large from 1440 px. They exist once, in
  `src/packages/design-system/src/styles/breakpoint.ts`, and `next-yak` resolves them at build time.
- **Two kinds of queries.** `viewport` is for the shell and for what renders in a portal (dialogs, sheets, hover cards).
  `mainArea` is for everything inside a page: a container query on `main`, so a page is right beside the agent panel too.
- **Full width by default.** Lists, tables and work areas fill the main area. Only pages that are a form ask for
  `ContentWidth.Form`.
- **Reading text keeps its measure.** `--measure-prose` is `50ch`, which is about 80 characters per line: `ch` is the
  width of a zero, and that is much wider than the average letter of the font. Large screens get a second column instead of longer lines.
- **Components may have their own threshold.** An unnamed container query on the component's own container describes the
  component, not the screen. `WorkspaceLayout` stacks below 720 px and `DocumentLayout` at 760 px, so a list stays beside its detail
  in a Studio window with the agent panel open.

## Status

Accepted

## Consequences

- `breakpoint.test.ts` fails when a media query or a query on `main` contains a width of its own.
- A query on `main` never matches in a portal. A component used in both places needs `viewport` or its own container.
- An element with its own container must not take its width from its content, such as a hover card: it collapses to zero.
- Nothing hides sideways overflow. The journey `open-every-page` of the skill `verify` opens every route from 375 to 1920 px and in the Studio at
  1024 px.
