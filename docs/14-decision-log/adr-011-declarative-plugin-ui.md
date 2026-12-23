# ADR-011: Declarative plugin UI and characters

## Context

Every rule system has its own character sheet, its own way to create a character and its own look. ADR-005 makes a rule
system a plugin of data and a small script, and forbids branches per system in app code. The app still has to show
something usable, accessible and safe for a plugin it does not know.

## Decision

We will let a plugin describe its UI as data in `pack.json` and render it with generic components from the design system.
A plugin ships no markup, no styles and no images.

- **Sheet.** Tabs, sections and fields. A field names a widget from a fixed list and the value it is bound to
  (`values.<key>`, `resources.<key>`, `entries:<type>`, `data.<path>`, `tags`, `rolls`). `values` in the pack carries
  labels and limits. An unknown widget shows nothing and a missing value a dash, so one bad field never breaks a sheet.
- **Workflows.** A flow is a list of steps of a fixed kind (`select-entry`, `choices`, `values`, `equipment`, `text`,
  `review`), each with an optional condition. The hooks `options` (what a step offers) and `validateStep` (why it is not
  complete) are optional. The same runner shows creation, level up and rest.
- **Theme.** Accent colors per mode and a heading font from a list, nothing else: background, surfaces, borders, text and
  status colors always come from the app, so a campaign does not look like a foreign body next to the other pages. Missing
  accent tokens are mixed from the neutral ones with integers, described in `theme/theme-reference.json`, which TypeScript and C# both read.
- **Contrast.** The import calculates every text and background pair of both modes and refuses the plugin when one is
  below WCAG AA (4.5:1 for text, 3:1 for the accent as a shape). The message names mode, pair and ratio.
- **No surface tint.** A first version let a plugin tint the surfaces with `surface-tint`. The token stays valid in API v1
  but has no effect on the look or on the contrast check. A plugin that sets it installs as long as its accent colors pass
  the contrast check on the app's own surfaces. One whose accent was readable only on its own tint is refused on a new
  install. A plugin version that is already stored stays usable: the server checks its bundle at every start, but a failure
  is only logged.
- **Scope of the theme.** `ThemeScope` sets the tokens on an element around the campaign page, and dialogs and menus open
  inside it. It paints no background, so the page background of the app shows through. Header, context bar and every page outside a campaign stay neutral.
- **Character.** An aggregate with the finished `state` and at most one open `draft` (flow, step, state). The client saves
  the draft while the player types. Finishing a flow runs `validateStep` for every step on the server. A repeated flow
  starts without its last choices. What happens to them depends on its kind:
  - `advance`: they stay in `choices`, renamed from `<workflow>#<choice>` to `<workflow>@<level>#<choice>`, where
    `<level>` is the level before it is raised again. So the bonuses and options of every level up are kept.
    Picked entries are also added to `entries`, so that prerequisites and later flows see them.
  - Any other flow, such as a rest: they are removed, and entries picked in it stay with the character. Otherwise the
    state would grow with every rest.
- **Access.** Every member creates characters. The owner and the game masters see and change one; for everybody else it does
  not exist. [ADR-013](adr-013-characters-belong-to-users.md) extends this to characters outside a campaign.

## Status

Accepted

## Consequences

- A new look or a new kind of step needs a minor version of the plugin API (this is 1.3). An app with an older API refuses
  such a plugin.
- A rule system is recognized by its accent and heading font only.
- Neutral design system tokens cannot change without the theme reference; a test compares both.
- The state of a character is opaque JSON for the core. Only the plugin knows whether it is valid.
- Current resource values (damage taken, slots used) are stored apart from the state ([ADR-022](adr-022-play-values-and-stored-calculation.md)).
- Creation offers the open compendium entries of the character's campaign, and the plugin pack only as a fallback
  ([ADR-019](adr-019-compendium-entries-in-rule-plugins.md)).
- API 1.6 adds text fields of a step (`fields`, stored in `data.details.<id>`), the sheet sections shown next to every
  step (`preview`), the filters `anyTags` and `exceptIds`, and `exceptRoles` for lists of entries on the sheet.
- API 1.7 adds the areas of a sheet (header, side, main), rests, the widgets of a playable sheet, how a field can be changed
  (`edit`), the condition of a workflow (`when`) and what a step brings (`gains`). A rest can be data of the sheet now; a
  rest as a workflow still works.
- API 1.9 adds the hook `describeOptions` (subtitle, ability, bonus and group of an option), the sheet widget `ability`
  with its saving throw and skills, the area `start`, `facts`, `marks` and `hideEmpty` of a sheet field, proficiency and
  notes of a roll, and the `attribution` of a pack.
- API 1.10 adds `sheet.print` (pages with blocks at fixed positions) and `DerivedStats.texts` (localized values such as speed
  and size, bound with `texts.<key>`). See ADR-026.
- API 1.11 adds the pack field `rarity` (level and name of the rarity of an entry). See ADR-036.
- API 1.12 adds the pack field `entryViews` (which values of an entry its card or stat block shows). See ADR-046.
- API 1.13 adds the pack field `facets` (which values of an entry type can be filtered). See ADR-040.
- "Next" in a workflow never blocks. A step with open points is marked, and only "Finish" needs all of them.
- The `review` step is a summary, not the sheet: what was chosen in each step with a way back, and the values the plugin
  lists in `values` of that step, as plain text. Without `values` it shows the choices only.
- Theme errors are found at import, not by a player who cannot read a button.
