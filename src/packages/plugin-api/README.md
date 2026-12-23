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

## What is inside

| Import | Content |
|---|---|
| `@lorewyrm/plugin-api` | Types, `definePlugin`, helpers |
| `@lorewyrm/plugin-api/testing` | Fake host, golden cases, contract check. Needs Node |
| `@lorewyrm/plugin-api/theme` | Resolves a theme to colors and checks its contrast |
| `@lorewyrm/plugin-api/host` | Runs plugins the way the app does |
| `@lorewyrm/plugin-api/schema/v1.json` | JSON Schema of manifest, pack and golden cases |
| `@lorewyrm/plugin-api/theme/theme-reference.json` | Neutral colors and contrast rules of the app |
| `@lorewyrm/plugin-api/host/shim-v1.js`, `…/host/primitives.js` | Classic scripts for another JavaScript engine. Read them as text, do not import them |

## Versions

Major and minor are the version of the host API: `1.11.x` describes API `1.11`, which `manifest.json` names in `api`. A
minor only adds. A patch changes the package, not the API. Versions under the npm tag `next` are previews that a running
Lorewyrm server may not support yet.
