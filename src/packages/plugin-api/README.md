# @lorewyrm/plugin-api

The contract between [Lorewyrm](https://github.com/lehmamic/lorewyrm) and its rule system plugins: types, JSON Schema,
the host scripts that run a plugin, and a test kit.

```sh
npm install --save-dev @lorewyrm/plugin-api
```

## Write a plugin

`src/system.ts` exports the plugin. Bundle it into one classic script, a plugin cannot load modules at runtime.

```ts
import { definePlugin } from '@lorewyrm/plugin-api';

export default definePlugin({
  deriveStats: (character) => ({ values: character.values }),
  resolveRoll: ({ roll }, host) => {
    const { total, dice } = host.dice.roll('1d20');
    return { type: roll.type, total, dice, outcome: null };
  },
});
```

Hooks return only integers. There is no `Date`, no `Math.random` and no network: use `host.dice` and `host.random`.

## Test it

```ts
import { readPluginDirectory, verifyPluginContract } from '@lorewyrm/plugin-api/testing';

const { bundle, golden } = readPluginDirectory('.');
const failures = verifyPluginContract(bundle, golden);
```

`readPluginDirectory` reads the built `dist/manifest.json`, `dist/pack.json` and `dist/system.js`, and the cases in
`golden.json`. An empty list of failures means that the plugin fulfils the contract.

### Characters of earlier versions

Every version has to migrate the characters of all earlier ones. Keep finished characters of each release as
`migrations/fixtures/<version>/<name>.json`, one `CharacterDraft` per file, and check them too:

```ts
import { readPluginDirectory, verifyPluginMigrations } from '@lorewyrm/plugin-api/testing';

const { bundle, compendium, snapshots } = readPluginDirectory('.');
const { failures, migrated } = verifyPluginMigrations(bundle, snapshots, { compendium });
```

Each character goes through `migrate`, then `validateStep` must find no issue in the workflows of the kind `create` and `deriveStats` must not
throw. Without the hook `migrate` the character stays as it is and is checked all the same. `lorewyrm plugin release` of
[`@lorewyrm/cli`](https://www.npmjs.com/package/@lorewyrm/cli) writes the snapshots of a new version. Add a character for every new part
of the state, a carried over one does not know it.

The server calls `migrate` once per character with the finished state and its `play` values, and once with the state of an open workflow.
`migrateStatblock` (API `1.14`) does the same for the values of a stat block. Keep `play` in the answer, a character
that loses it is not saved. Throw when a state cannot be migrated: the old one stays and the next version tries again.

## What is inside

| Import | Content |
|---|---|
| `@lorewyrm/plugin-api` | Types, `definePlugin`, helpers |
| `@lorewyrm/plugin-api/testing` | Fake host, golden cases, contract check, migration of earlier characters. Needs Node |
| `@lorewyrm/plugin-api/theme` | Resolves a theme to colors and checks its contrast |
| `@lorewyrm/plugin-api/host` | Runs plugins the way the app does |
| `@lorewyrm/plugin-api/schema/v1.json` | JSON Schema of manifest, pack and golden cases |
| `@lorewyrm/plugin-api/theme/theme-reference.json` | Neutral colors and contrast rules of the app |
| `@lorewyrm/plugin-api/host/shim-v1.js`, `…/host/primitives.js` | Classic scripts for another JavaScript engine. Read them as text, do not import them |

## Theme

`pack.theme` styles the displays of your plugin: character sheet, character creation and level-up, stat blocks, compendium entries and print.
Everything around them stays in the Lorewyrm design. Every color has a `dark` and a `light` value, and there is no own CSS.

```json
{
  "theme": {
    "tokens": {
      "accent": { "dark": "#d13438", "light": "#8a1c16" },
      "accent-text": { "dark": "#ff9592", "light": "#8a1c16" },
      "surface": { "dark": "#221a17", "light": "#faf3e3" },
      "header": { "dark": "#4a1f1a", "light": "#e8d7ae" }
    },
    "headingFont": "serif"
  }
}
```

| Token | Colors | Not set |
|---|---|---|
| `accent`, `accent-hover`, `accent-soft`, `accent-text`, `accent-contrast`, `brand`, `brand-soft` | Actions, links and highlights | Derived from `accent`, else Lorewyrm |
| `surface` (API 1.18) | Background of a display. Raised areas, hover, muted text and status colors on it are derived from it | Lorewyrm |
| `border` (API 1.18) | Frames | Lorewyrm |
| `divider` (API 1.18) | Lines between rows and sections | `border` |
| `header` (API 1.18) | Bar of a header line of a section, a table or a stat block title | No bar |
| `header-text` (API 1.18) | Text on that bar, needs `header` | Text color |

`headingFont` is `sans`, `serif` or `mono`. `surface-tint` is accepted and ignored.

The text color cannot be set, so a `surface` has to stay readable with the Lorewyrm text. `plugin test` and the upload refuse a theme below
WCAG AA contrast and name each pair.

## Header of the sheet

`pack.sheet.header` (API 1.19) puts sections of your sheet into a header above all others: who the character is, the way to the next
level, the hit points and the most important values. It holds no fields of its own. Each place names the `id` of a section in
`sheet.sections`, and a section without a place stays where it is. A plugin without `header` keeps its sheet as it is.

| Place | Sections | What it shows |
|---|---|---|
| `identity` | 1 | One line about who the character is. Only fields of the widgets `text`, `entries` and `number` |
| `progress` | 1 | The way to the next level. The first `experience` field gets the bar |
| `hitPoints` | 1 | The card of the hit points, from exactly one `hit-points` field. Its other fields, such as dice, stand in the same card |
| `atZero` | 1 | Replaces that card while the hit points are 0. Needs `hitPoints` |
| `core` | 1 to 4 | The most important values, conditions and toggles |

```json
{
  "header": {
    "identity": "who",
    "progress": "experience",
    "hitPoints": "health",
    "atZero": "last-breath",
    "core": ["abilities", "conditions"]
  }
}
```

- Name at least one place.
- A section takes one place only.
- A placed section ignores its `area` and cannot be on a `tab`.

`plugin test`, `plugin release` and the upload refuse a header that breaks these rules.

## Rename an entry

An entry whose id changes names its former ids in `replaces` (API 1.17). The app then leads every old id to the new entry and rewrites the
stored references. Your plugin only sees the new id. `lorewyrm plugin test` and `verifyPluginMigrations` replace the old ids in the
snapshots of `migrations/fixtures/` in the same way before `migrate`, so never edit those files.

```json
{ "id": "demo:feature:keen-sight", "type": "feature", "replaces": ["demo:feature:sharp-eyes"] }
```

- Keep `replaces` in later versions. Dropping it while the entry stays ends the alias for ids that are not rewritten yet.
- A merge is several ids in one `replaces`.
- `plugin test` knows only the entries of the version it tests. When `a` became `b` and later `b` becomes `c`, let `c` name both, or a
  snapshot that still has `a` fails. The server also knows the earlier versions.
- Refused: a replaced id that is still an entry of the same package, two entries that replace the same id, a circle, and another type or rule
  system. A replaced id that another active package still has only warns.

## Versions

Major and minor are the version of the host API: `1.19.x` describes API `1.19`, which `manifest.json` names in `api`. A
minor only adds. A patch changes the package, not the API. Versions under the npm tag `next` are previews that a running
Lorewyrm server may not support yet.
