# ADR-026: Print views

## Context

At the table people want paper: the character sheet, spell cards and monster cards, in English or German. The D&D sheet
should look like the official one. Printing must not show more than the viewer may open (ADR-008), and the app knows no rule
system (ADR-005).

## Decision

We will print web pages with print CSS, on own routes outside the app shell.

- **`window.print()` instead of a PDF library.** It works in the browser and in Electron, and both save as PDF. There is no
  second place that renders or checks licenses. The dialog opens only on a click, after all data is there.
- **The plugin declares the layout.** `sheet.print` (API 1.10) places blocks on pages, and generic components render them.
  Without it the sections of the sheet are printed in a simple flow.
- **The language belongs to the print.** It is the URL parameter `lang`. `LocaleScope` translates only the printed content
  and does not change or store the language of the app.
- **No more than on screen.** All queries use `network-only`. Locked entries are left out of the cards and counted on
  screen; on the sheet they show only their name. Only the plugin pack fills in for an entry the server does not have.
- **Nothing is cut off silently.** Lists are measured in the browser. The rest goes to a continuation page, long spells to
  further numbered cards.
- **Tracked values stay blank**, such as current hit points and used spell slots. Maximums, coins and calculated values are
  printed.
- **No artwork of Wizards of the Coast.** Layout and labels follow the official sheet; logo, illustrations, ornaments and
  fonts do not.

## Status

Accepted

## Consequences

- A print view sends no mutation, also when the stored calculation is old.
- One print holds at most 200 cards, the limit of `compendiumEntriesByIds`.
- Game master notes of a stat block are not printed, and players have no print view of a stat block.
- The browser decides on margins and scale. The sheet is made for A4 and US Letter at 100 %.
