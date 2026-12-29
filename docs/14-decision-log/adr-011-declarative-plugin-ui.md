# ADR-011: Let plugins describe their UI as data

## Status

Accepted

## Context

Every rule system has its own character sheet, its own way to create a character and its own look. App code must not branch on a system
([ADR-005](adr-005-generic-rule-systems-as-plugins.md)). The app still has to show something usable, accessible and safe for a plugin
it does not know.

## Decision

We will let a plugin describe its sheet, workflows and theme as data and render them with generic components of the app. A plugin ships
no markup, styles or images.

## Consequences

- A plugin can only use the widgets and step kinds the app knows. A new one needs a new minor of the plugin API and a release of the app.
- An unknown widget or a missing value shows nothing instead of breaking the sheet.
- A theme sets only accent colors and a heading font, so systems look less distinct than with styles of their own.
- The import refuses a theme below WCAG AA contrast.
- The state of a character is opaque JSON for the app. Only the plugin knows whether it is valid. The app cannot hide a part of it from
  the players who may read the character, so private texts belong into the notes of the play values, which the server leaves out.
