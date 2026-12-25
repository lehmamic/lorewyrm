# ADR-047: Apply plugin themes only to plugin displays

## Status

Accepted

## Context

The theme of a rule plugin applied to every page of a campaign, so Lorewyrm looked different from campaign to campaign. Sheets, stat blocks and
entries outside a campaign had no theme. Plugins want to shape their own displays more than an accent and a heading font allow
([ADR-011](adr-011-declarative-plugin-ui.md)).

## Decision

We will apply the theme of a plugin only to plugin displays, through one shared shell, inside and outside a campaign. The app around them and its
own actions keep the Lorewyrm design. A theme stays data made of design tokens, not CSS.

## Consequences

- Lorewyrm looks the same in every campaign.
- Every new plugin display has to use the shell, else it stays neutral.
- A display outside a campaign needs the theme delivered with its data.
- A plugin can also color surface, lines and header bars. These colors are checked for contrast like the accent.
- Campaigns with an existing plugin theme change visibly, because the app around the displays loses its colors.
