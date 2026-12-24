# @lorewyrm/design-system

Tokens, components and theme for the web app and the Studio. Extracted from the clickable prototype
(`prototype/web/styles.css`) and made consistent. The look is modern and clean (Linear, Notion, Raycast): dark
slate surfaces, one blue accent, a blue → indigo → violet brand gradient for primary actions and a soft ambient
glow behind the app. Dark mode first, light mode is complete.

Component APIs follow [shadcn/ui](https://ui.shadcn.com): compound components on [Radix](https://www.radix-ui.com)
primitives (`radix-ui`), [cmdk](https://cmdk.paco.me) for command menus and comboboxes, and
[lucide](https://lucide.dev) icons. Styling is `next-yak`.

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

| Group | Components |
|---|---|
| Core (`components/core`) | `Button` (primary, secondary, ghost, destructive, link; xs–lg; loading; `asChild`), `IconButton` (`isBusy` turns the icon), `Badge`, `Kbd`, `Separator`, `Avatar`, `AvatarGroup`, `Skeleton`, `Spinner`, `Heading`, `Text`, `VisuallyHidden`, `Logo` (full, mark, tile on `--surface`; simplified mark at `sm`), `IconTile`, `StatusDot`, `CountBadge` (unread count on an icon button), enums `ControlSize`, `Tone` |
| Forms (`components/forms`) | `Label`, `Field` (+ `useFieldControl`), `Input`, `Textarea`, `SearchInput`, `Checkbox`, `RadioGroup`, `Switch`, `Select` (+ compound parts), `Combobox`, `SegmentedControl`, `ToggleChip`, `ToggleChipGroup`, `NumberInput`, `TagInput`, `MarkdownEditor` (CodeMirror 6, extra `extensions`), `markdownReferenceCompletion` (extension: `@` and `[[` open a list of references), `MarkdownField` (editor with write/preview toggle, own preview through `renderPreview`), enum `MarkdownFieldMode` |
| Date & time (`components/date-time`) | `Calendar`, `DatePicker`, `TimePicker`, `DateTimePicker`, js-joda formatting helpers (`formatLocalDate`, `formatLocalDateTime`, …) |
| Overlays (`components/overlays`) | `Dialog`, `AlertDialog`, `Sheet` (with `modal={false}` and `keepsFocus` on its content: opens next to the work, takes no focus and stays open; `SheetSide.Bottom` for phones), `Popover`, `DropdownMenu`, `HoverCard`, `Tooltip`, `Command`, `CommandDialog`, `CommandHighlight` |
| Layout (`components/layout`) | `AppShell` (+ `AppShellHeader`, `AppShellBrand`, `AppShellNav`, `AppShellNavItem`, `AppShellActions`, `AppShellMain`, `AppShellAside`: resizable panel for the slots `aside` and `toolPanel`, enum `AppShellAsideKind`), `ToolRail` (+ `ToolRailButton`: icons at the right edge for the slot `toolRail`), `ToolPanel` (+ `ToolPanelHeader`, `ToolPanelTitle`, `ToolPanelBody`: content of a tool, `hidden` keeps it mounted), `ContentArea` (padding and width of a page, enum `ContentWidth`), `WorkspaceLayout` (+ `WorkspaceSidebar`, `WorkspaceHeader`, `WorkspaceSubtitle`, `WorkspaceContent`: a list beside its detail), `ContextBar` (+ `ContextBarLabel`, `ContextBarContent`, `ContextBarNav`, `ContextBarNavItem`, `ContextBarActions`), `DocumentLayout` (+ `DocumentMain`, `DocumentAside`, `DocumentFooter`; `isReading` keeps the text at reading width with the aside next to it), `Expandable`, `SettingsLayout`, `SettingsSection` (+ `SettingsSectionBody`, `SettingsSectionFooter`, `tone`: `SettingsSectionTone`), `SettingRow` |
| Navigation (`components/navigation`) | `Tabs` (pill, underline; the list scrolls with a faded edge, with `isWrapping` it wraps from tablet width), `Breadcrumb`, `NavList`, `NavSection`, `NavItem`, `Stepper`, `Accordion` |
| Feedback (`components/feedback`) | `ActivityPill` (says what happens on its own right now or, at the bottom, which state the app is in; takes no clicks), `Alert`, `Banner` (a hint with an action that can be closed for good), `Toaster`, `toast()`, `dismissToast()`, `useToasts()` |
| Data display (`components/data-display`) | `Card`, `Table`, `EmptyState`, `MemberList` with `MemberRow`, `DescriptionList`, `Tag`, `Progress`, `Stat`, `ConditionMonitor`, `HitPointBar`, `Pips` (tick off uses), `ProficiencyMark` (none, half, proficient, expertise), `HintMark` (short mark next to a value that shows its label and reason on click), `SlotGrid`, `SortableList` (rows to drag or to move with buttons, for keyboard and touch), `DicePool`, `RarityBadge` and `RarityName` (six levels of rarity; the badge always names it, never place it on `--surface-3`), enum `RarityLevel`, `MarkdownView` (`react-markdown` + GFM, no raw HTML, extra `remarkPlugins` and `components`); `FlowGraph` from the separate entry point `@lorewyrm/design-system/flow-graph`, so its libraries load on demand |
| Print (`components/print`) | `PrintPaper` (black on white in both themes, around everything that is printed), `PrintPage` (a page in units of its own) with `PrintFrame` (panel, oval, shield, none), `PrintMark` (circle, diamond; empty, half, full, double), `PrintCardGrid` with `PrintCard` (small 63 × 88 mm, wide) |
| Theme (`theme`) | `ThemeProvider`, `useTheme`, `ThemeToggle`, `Theme`, `ThemeScope`, `usePortalContainer`, enum `HeadingFont` |

`ThemeScope` overrides the accent colors and the heading font for a part of the page (a campaign of a rule system). It takes
resolved tokens (`ThemeScopeTokens`), or `null` for the neutral look. Surfaces, text and status colors are
inherited, and the scope paints no background. Overlays render into the scope through
`usePortalContainer()`, so a new overlay component **must** pass it to its Radix portal. The scope must not create a
stacking context, otherwise dialogs slip under the app header. New titles use `--font-heading`.

`highlightElement(element)` scrolls to an element and outlines it for a moment.

Date and time values are js-joda types: `LocalDate`, `LocalTime` and `LocalDateTime` (`null` for none), formatted for
display in English or German from the `locale` prop (see
[ADR-002](../../../docs/14-decision-log/adr-002-js-joda-for-dates-and-times.md)). Compare them with `equals`, never
with `===`.

Only two formats exist: a `locale` starting with `de` formats in German with a 24-hour clock, every other value and a
missing `locale` format in English (US) with a 12-hour clock. Apps pass the active Lingui locale.

Multi-line text is Markdown: edit it with `MarkdownField` (or `MarkdownEditor` alone) and show it with
`MarkdownView`. The editor is a contenteditable, not a `<textarea>`: in tests, change its text through
`typeInMarkdownEditor` or `replaceMarkdownEditorText` from `@lorewyrm/design-system/testing`, and call
`installEditorTestPolyfills()` once in the Vitest setup (jsdom has no layout).

## Showcase and tests

```bash
npm run showcase                                  # all tokens and components, http://localhost:6006
npm test --workspace=@lorewyrm/design-system       # Vitest, Testing Library, axe
```

Every component has a test next to it with behavior checks (keyboard included) and an axe accessibility check.
`src/tokens/tokens.test.ts` guards the rules below for the whole package: every `var(--…)` is defined, no raw
colors, no inline styles, no native `<select>` or date/time inputs, and dark and light mode define the same tokens.

## Brand assets

`src/components/core/logo-paths.ts` is the single source of the Lorewyrm mark and wordmark. `npm run build:brand`
(`scripts/build-brand.ts`) generates the SVGs in `docs/brand/`, the favicons in `src/web/public/` and the Studio
icons in `src/studio/build/` from it, with colors from `src/tokens/primitives.css`. The wordmark paths are Plus Jakarta
Sans converted to outlines; a new wordmark has to be converted again before it goes into `logo-paths.ts`.

## Tokens

All values live in `src/tokens/` as CSS custom properties, in three layers:

| Layer | File | Examples |
|---|---|---|
| Primitives | `primitives.css` | `--ink-900`, `--slate-200`, `--blue-500`, `--violet-400`. Never use them in components. |
| Semantic | `colors.css`, `elevation.css` | `--bg`, `--surface`, `--surface-2`, `--surface-3`, `--surface-overlay`, `--hover`, `--active`, `--border`, `--border-strong`, `--text`, `--text-2`, `--muted`, `--accent`, `--accent-text`, `--accent-soft`, `--brand`, `--grad-brand`, `--success`, `--warning`, `--danger`, `--info` (each with `-soft`), entity kinds `--spell`, `--monster`, `--item`, `--rule`, `--world`, `--npc`, `--doc`, `--dm`, shadows `--shadow-xs` … `--shadow-lg`, `--shadow-popover` |
| Scales | `typography.css`, `spacing.css`, `motion.css`, `focus.css` | `--font-heading` (titles; a `ThemeScope` may set it to `--font-serif` or `--font-mono`), `--font-size-2xs` (11) … `--font-size-3xl` (32), `--font-weight-*`, `--line-height-*`, `--tracking-*`, `--space-1` (4px grid, `--space-N` = N × 4px, plus `-0-5`, `-1-5`, `-2-5`, `-3-5`), `--radius-xs` … `--radius-full`, `--control-height-xs` … `--control-height-lg`, `--icon-size-*`, `--layout-*`, `--z-*`, `--duration-*`, `--ease-*`, `--transition-colors`, `--focus-ring-*`, `--focus-halo` |
| Print | `print.css` | `--print-paper`, `--print-ink`, `--print-line`, `--print-unit`, `--print-card-*`, `--print-font-size-xs` … `-lg`, the page margin. The same in both themes, only for `components/print` and printed views |

Semantic colors and shadows are defined per theme (`:root[data-theme='dark' | 'light']`). Reduced motion sets all
durations to 1ms.

Rules:

- Components use semantic tokens only. A missing value means a missing token: add it to `src/tokens/` for both
  themes, do not inline it.
- Tones (`Tone` enum: neutral, accent, brand, success, warning, danger, info and the entity kinds) map to colors
  through `src/styles/tone.ts`.
- Shared CSS lives in `src/styles/`: `breakpoint.ts` (see below), `focus.ts` (focus ring), `field.ts` (inputs and field triggers), `surface.ts`
  (popover surface, list items, group labels), `motion.ts` (keyframes), `tone.ts`.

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
  agent panel. It never matches outside of `main`.
- `viewport` (with `@media`) measures the window. Use it for the shell and for content of dialogs, sheets and hover cards.
- A threshold of a single component is an unnamed container query on its own container.
- `src/styles/breakpoint.test.ts` rejects every other width, also in `@lorewyrm/shared`, the web app and the Studio. Reasons:
  [ADR-030](../../../docs/14-decision-log/adr-030-layout-breakpoints-and-container-queries.md).

## Conventions

- One component per file, kebab-case, styled components in `<name>.styled.tsx` next to it. Interpolated mixins end
  with `;` (`${focusRing};`), otherwise `next-yak` cannot resolve them.
- Variants and sizes are string enums (`ButtonVariant`, `ControlSize`, `Tone`, …); compare against the constants.
- No texts inside the design system. Visible texts and accessible names come through props. Optional affordances
  appear only when their label is given (for example the close button of a dialog only with `closeLabel`).
- No native `<select>`, `<input type="date|time|datetime-local">`: use `Select`, `Combobox`, `DatePicker`,
  `TimePicker`, `DateTimePicker`.
- Icon-only buttons are `IconButton` with a required `label` (accessible name and tooltip).
- Links that look like buttons use `<Button asChild><a href="…">…</a></Button>`.
- Dates are formatted with js-joda (`date-format.ts`), numbers with `Intl`; components take a `locale` prop where they
  format.
