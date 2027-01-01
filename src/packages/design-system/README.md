# @lorewyrm/design-system

Tokens, components and theme for the web app and the Studio. Dark mode first, light mode is complete.

Component APIs follow [shadcn/ui](https://ui.shadcn.com): compound components on [Radix](https://www.radix-ui.com) primitives. Command menus and
comboboxes use [cmdk](https://cmdk.paco.me), icons come from [lucide](https://lucide.dev), and styling is `next-yak`.

## Usage

```tsx
import '@lorewyrm/design-system/tokens.css';
import { Button, ButtonVariant, ThemeProvider } from '@lorewyrm/design-system';

export function App() {
  return (
    <ThemeProvider storageKey="dm-tool-theme">
      <Button variant={ButtonVariant.Primary}>New Campaign</Button>
    </ThemeProvider>
  );
}
```

`ThemeProvider` sets `data-theme` on `<html>` (`dark`, `light`, or `system` following the OS) and provides the
tooltip context. Mount `<Toaster />` once near the root to show toasts from `toast()`.

## Components

`npm run showcase` shows the components with their variants. `src/index.ts` is the full list of exports, with the parts of the compound components.

| Group | Components |
|---|---|
| Core | `Avatar`, `AvatarGroup`, `Badge`, `Button`, `CountBadge`, `Heading`, `IconButton`, `IconTile`, `Kbd`, `Logo`, `Separator`, `Skeleton`, `Spinner`, `StatusDot`, `Text`, `VisuallyHidden` |
| Forms | `Checkbox`, `ChoiceCard`, `ChoiceCheckCard`, `ColorSwatchPicker`, `Combobox`, `Field`, `ImageCropper`, `ImagePicker`, `Input`, `Label`, `MarkdownEditor`, `MarkdownField`, `NumberInput`, `RadioGroup`, `SearchInput`, `SegmentedControl`, `Select`, `Switch`, `TagInput`, `Textarea`, `LevelStepper`, `ToggleChip`, `ToggleTile`, `ToggleChipGroup` |
| Date and time | `Calendar`, `DatePicker`, `DateTimePicker`, `MonthCalendar`, `MonthCalendarEntry`, `TimePicker` |
| Overlays | `AlertDialog`, `Command`, `CommandDialog`, `Dialog`, `DropdownMenu`, `HoverCard`, `InfoPopover`, `Popover`, `Sheet`, `Tooltip` |
| Layout | `AppShell`, `ContentArea`, `ContextBar`, `DocumentLayout`, `Expandable`, `FilteredGroups`, `SettingRow`, `SettingsLayout`, `SettingsSection`, `ToolPanel`, `ToolRail`, `WorkspaceLayout` |
| Navigation | `Accordion`, `Breadcrumb`, `NavList`, `Stepper`, `Tabs`, `Tree` |
| Feedback | `ActivityPill`, `Alert`, `Banner`, `Toaster` with `toast()` |
| Data display | `BookCover`, `Card`, `Checklist`, `ConditionMonitor`, `Cover`, `DescriptionList`, `DicePool`, `EmptyState`, `HintMark`, `HitPointBar`, `HitPointMeter`, `MarkdownView`, `MemberList`, `Pips`, `ProficiencyMark`, `Progress`, `RarityBadge`, `RarityName`, `ReorderHandle`, `ReorderItem`, `ReorderList`, `SlotGrid`, `SortableList`, `Stat`, `StatToggle`, `StatusMark`, `Table`, `Tag` |
| Print | `PrintPaper`, `PrintPage`, `PrintFrame`, `PrintMark`, `PrintCard`, `PrintCardGrid` |
| Theme | `ThemeProvider`, `ThemeScope`, `AppThemeScope`, `ThemeToggle` |

What the names do not say:

- `Calendar` picks a date. `MonthCalendar` is a month sheet whose days hold content (`renderDay`) and offer one action (`dayAction`).
- `DocumentLayout` puts `DocumentAside` beside `DocumentMain`, whichever comes first. In one column they follow the order in the code. `isStacked`
  keeps one column in every width.
- `FlowGraph` has its own entry point `@lorewyrm/design-system/flow-graph`, so that its libraries load on demand.
- `Sheet` with `modal={false}` and `keepsFocus` on its content opens next to the work, takes no focus and stays open.
- `Stat` takes a button or link in its label, value and hint. Each stays above the hit area of the `action`, which covers
  the card.
- `StatToggle` stands beside `Stat` cards in the same size. Without `onPressedChange` it shows only name and state.
  A click anywhere on the card toggles, except on a link in `shownLabel`.
- `StatToggle`, `HitPointBar`, `Pips`, `ConditionMonitor` and `DicePool` take a `shownLabel`, shown instead of `label`,
  for example as a link. `label` stays the name for assistive technology. A group of `FilteredGroups` takes a `heading`
  the same way. `Pips` also takes a `note`, muted text between the header and the pips.
- `ToggleChipGroup` chooses several chips. With `type="single"` it chooses one, which cannot be taken back.
- `FilteredGroups` takes an `action` per group, which stands beside its heading, and an `aside`, which stands there too
  and wraps below it when narrow. `filters` are further chips that show their own groups.
- `ToolPanel` with `hidden` stays mounted.
- `InfoPopover` explains a text or an icon (`icon` with `label`) on hover, and keeps it open after a click, tap or key. A button inside closes it
  with `PopoverClose`.
- `toast()` with an `id` replaces the toast with that id, restarts its time and announces it again.
- `ActivityPill` shows what happens on its own right now and takes no clicks. `Banner` is a hint that can be closed for good.
- `markdownReferenceCompletion` is an extension for `MarkdownEditor`: `@` and `[[` open a list of references.
- `ImageCropper` chooses a square section of a picture. `cropAreaOf` turns its value into pixels for cutting it.
- Never place `RarityBadge` on `--surface-3`.
- `PrintPaper` goes around everything that is printed. It is black on white in both themes.
- `loadHeadingFont(font)` loads the font of a `HeadingFont`, for a view that measures its text before it is shown.
- `highlightElement(element)` scrolls to an element and outlines it for a moment.

### Theme of a part of the page

`ThemeScope` overrides tokens for a part of the page (a display of a rule system). It takes resolved tokens (`ThemeScopeTokens`), or `null`, which
leaves no box and no token behind. Every group is optional: accent and brand, the filled button (`fill`), the own `surface` with what is mixed from
it, `lines` (border and divider) and the `header` line. The scope paints nothing itself, the caller paints a surface and a frame. Border, divider,
header line and heading font are also set for print (`--print-*`), because `PrintPaper` resets the screen tokens.

`AppThemeScope` goes back to the look of the app inside a `ThemeScope`, for an action of the app, and its overlays open on the body. It works
because the token blocks in `src/tokens/` also apply to `[data-app-theme]`: a token that `ThemeScope` sets **must** be declared there, a test checks it.

Overlays of a scope open on the body, in an element with the same tokens, so that nothing around the scope clips or covers them. They get it from
`usePortalContainer()`, so a new overlay component **must** pass it to its Radix portal. New titles use `--font-heading`, lines between rows and sections
`--divider`, and a header line `var(--header-bg, …)` with `var(--header-text, …)` and `var(--header-padding, 0)`.

### Dates and Markdown

Date and time values are js-joda types, `null` for none (see [ADR-002](../../../docs/14-decision-log/adr-002-js-joda-for-dates-and-times.md)).
Compare them with `equals`, never with `===`. A `locale` that starts with `de` formats in German with a 24-hour clock, every other value in English
(US) with a 12-hour clock. Apps pass the active Lingui locale.

Multi-line text is Markdown: edit it with `MarkdownField` (or `MarkdownEditor` alone) and show it with
`MarkdownView`. The editor is a contenteditable, not a `<textarea>`: in tests, change its text through
`typeInMarkdownEditor` or `replaceMarkdownEditorText` from `@lorewyrm/design-system/testing`, and call
`installEditorTestPolyfills()` once in the Vitest setup (jsdom has no layout).

## Showcase and tests

```bash
npm run showcase                                  # all tokens and components, http://localhost:6006
npm test --workspace=@lorewyrm/design-system       # Vitest, Testing Library, axe
```

Every new component needs a test of its behavior (keyboard included) with an axe check, and a place in the showcase.
`src/tokens/tokens.test.ts` guards the rules below for the whole package: every `var(--…)` is defined, no raw
colors, no inline styles, no native `<select>` or date/time inputs, and dark and light mode define the same tokens.

## Brand assets

`src/components/core/logo-paths.ts` is the single source of the Lorewyrm mark and wordmark. `npm run build:brand`
(`scripts/build-brand.ts`) generates the SVGs in `docs/brand/`, the favicons in `src/web/public/` and the Studio
icons in `src/studio/build/` from it, with colors from `src/tokens/primitives.css`. The wordmark paths are Plus Jakarta
Sans converted to outlines; a new wordmark has to be converted again before it goes into `logo-paths.ts`.

## Tokens

All values live in `src/tokens/` as CSS custom properties:

| Layer | File | Examples |
|---|---|---|
| Primitives | `primitives.css` | `--ink-900`, `--slate-200`, `--blue-500`, `--violet-400`. Never use them in components. |
| Semantic | `colors.css`, `elevation.css` | `--bg`, `--surface`, `--surface-2`, `--surface-3`, `--surface-overlay`, `--hover`, `--active`, `--border`, `--border-strong`, `--divider`, `--header-*` (unset without a theme), `--text`, `--text-2`, `--muted`, `--accent`, `--accent-text`, `--accent-soft`, `--brand`, `--grad-brand`, `--success`, `--warning`, `--danger`, `--info` (each with `-soft`), entity kinds `--spell`, `--monster`, `--item`, `--rule`, `--world`, `--npc`, `--doc`, `--dm`, shadows `--shadow-xs` … `--shadow-lg`, `--shadow-popover` |
| Scales | `typography.css`, `spacing.css`, `motion.css`, `focus.css` | `--font-heading` (titles; a `ThemeScope` may set it to `--font-serif` or `--font-mono`), `--font-size-2xs` (11) … `--font-size-3xl` (32), `--font-weight-*`, `--line-height-*`, `--tracking-*`, `--space-1` (4px grid, `--space-N` = N × 4px, plus `-0-5`, `-1-5`, `-2-5`, `-3-5`), `--radius-xs` … `--radius-full`, `--control-height-xs` … `--control-height-lg`, `--icon-size-*`, `--layout-*`, `--z-*`, `--duration-*`, `--ease-*`, `--transition-colors`, `--focus-ring-*`, `--focus-halo` |
| Print | `print.css` | `--print-paper`, `--print-ink`, `--print-line`, `--print-unit`, `--print-card-*`, `--print-font-size-xs` … `-lg`, the page margin. The same in both themes, only for `components/print` and printed views |

Semantic colors and shadows are defined per theme (`:root[data-theme='dark' | 'light']`). Reduced motion sets all
durations to 1ms.

Rules:

- Components use semantic tokens only. A missing value means a missing token: add it to `src/tokens/` for both
  themes, do not inline it.
- Tones (`Tone` enum: neutral, accent, brand, success, warning, danger, info and the entity kinds) map to colors
  through `src/styles/tone.ts`.
- CSS that several components share lives in `src/styles/`.

## Breakpoints

| Range | Width |
|---|---|
| Phone | below 640 px |
| Tablet | 640 to 1023 px |
| Laptop | 1024 to 1439 px |
| Large | from 1440 px |

```ts
import { mainArea, viewport } from '@lorewyrm/design-system';

styled.div`
  @container ${mainArea.belowLaptop} {
    grid-template-columns: minmax(0, 1fr);
  }
`;
```

- `mainArea` measures the main area of the `AppShell`. Use it for everything inside a page, so that it fits beside the
  tool panel. It never matches outside of `main`.
- `viewport` (with `@media`) measures the window. Use it for the shell and for content of dialogs, sheets and hover cards.
- A threshold of a single component is an unnamed container query on its own container.
- `src/styles/breakpoint.test.ts` rejects every other width, also in `@lorewyrm/shared`, the web app and the Studio.

## Conventions

The frontend rules in [`AGENTS.md`](../../../AGENTS.md) apply. Also:

- Interpolated mixins end with `;` (`${focusRing};`), otherwise `next-yak` cannot resolve them.
- Visible texts and accessible names come through props. An optional control appears only when its label is given, for example the close
  button of a dialog only with `closeLabel`.
- Icon-only buttons are `IconButton` with a required `label` (accessible name and tooltip).
- Links that look like buttons use `<Button asChild><a href="…">…</a></Button>`.
