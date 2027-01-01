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

const { bundle, compendium, golden } = readPluginDirectory('.');
const failures = verifyPluginContract(bundle, golden, { compendium });
```

`readPluginDirectory` reads the built `dist/manifest.json`, `dist/pack.json` and `dist/system.js`, and the cases in
`golden.json`. An empty list of failures means that the plugin fulfils the contract. With `compendium`,
`host.entries.get` also finds the entries of your compendium packs, as it does on the server.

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
`additions` are not part of either, see [Rule options and additions](#rule-options-and-additions).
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

## Explain and lock options

These fields need API `1.19`: name it in `manifest.json`. An older minor is not checked for limits, so its locks would hold in the app only.

`description` on a choice or a fixed option is static text of a pack, also of a content pack. What depends on the character comes from the
hook `options`: `states` per choice key of the step, and `offer` for the entry list of a `select-entry` or `equipment` step.

```ts
import type { PluginV1 } from '@lorewyrm/plugin-api';

export const options: NonNullable<PluginV1['options']> = (request, host) => ({
  states: {
    'demo:class:warden#training': {
      description: host.localize({ en: 'Your class trains you.', de: 'Deine Klasse bildet dich aus.' }),
      options: { stealth: { group: { order: 1, label: 'Body' }, confirm: { title: 'Walk the night?' } } },
      limits: [{ options: ['stealth', 'climbing'], max: 1, reason: 'You can only learn one of these.' }],
      owned: [
        { id: 'demo:skill:lore', label: 'Lore', origin: 'Species' },
        { id: 'climbing', label: 'Climbing', origin: 'Background', repeatable: true },
      ],
    },
  },
});
```

Options are keyed by option id, entry id or value key. The plugin localizes every text with `host.localize`. A text of the state wins over the one of the pack, and its group over the one of
`describeOptions`. The `subtitle` of `describeOptions` stands beside the text.

A lock is a limit: at most `max` of `options` may be picked, and `max: 0` locks them outright. The app applies it to the draft at once.
Compute `max` in `options` when it depends on the character. `reason` is a whole sentence, because it is also the message of the server.

What counts as picked, only for the ids the limit names:

| Limit of | Picked |
|---|---|
| `states[<key>]` | `options` and `entries` of the selection of that key (also a table result, rolled or picked), the targets in `assign`, and the targets in `spend` with more than 0 |
| `offer` | The top-level entries of the character |

`pickedIds(selection)` returns the ids of a selection. A limit makes no sense for a roll `in-order`, where the player picks no target.

`validateStep` of the host also checks the limits, for a plugin with or without that hook, and reports each broken one as `limit-exceeded`.
A workflow cannot be finished while a limit is broken, also when the character broke it before. Saving a draft does not check them. An error
in `options` fails the check.

`owned` lists what the character already has, with its origin. It is not counted in a limit. An owned item with the id of an offered option
tells the app that this option is the same thing: the option of a `pick`, a `table` or the offer is locked and names the origin, numbers are locked only by limits. With `repeatable: true` (API `1.38`) the option can
be chosen again and only shows where the character already has it from. Name `1.38` in `manifest.json` when you use `repeatable`, an older
server refuses the package otherwise.

A roll on a `table` that lands on a locked result, or on no row, is stored with its `rolls` and empty `options`. A `validateStep` that requires
a result must check `options`, not only that the selection exists.

## Pick an option several times

An option or entry can be picked once in a choice, unless the state of the choice says otherwise. This needs API `1.61`:

```ts
import type { PluginV1 } from '@lorewyrm/plugin-api';

export const options: NonNullable<PluginV1['options']> = (request, host) => ({
  states: {
    'demo:class:warden#gifts': {
      options: { 'demo:gift:echo': { repeatable: true } },
      limits: [
        {
          options: ['demo:gift:echo'],
          max: 2,
          reason: host.localize({ en: 'Two echoes at most.', de: 'Höchstens zwei Echos.' }),
        },
      ],
    },
  },
});
```

The option can then be picked as often as the `count` of the choice and its limits allow. A limit counts the picks of one choice. When the
picks of several choices count together, for example those of each level, check that in `validateStep`. `repeatable` of an owned option is
something else: it lets the player pick what the character has from somewhere else.

The id stands in `options` or `entries` of the selection once per pick. Each pick has its own answers to the choices that the option or entry
brings:

| Pick | Key of its choice |
|---|---|
| First | `demo:gift:echo#skill` |
| Second | `demo:gift:echo#skill@2` |
| Third | `demo:gift:echo#skill@3` |

- `traceEntries`, `openChoices` and `chosenOptions` know the picks. `sources` of a traced entry has one element per pick, a further one with its
  number in `pick`. Build and read keys with `choiceKey(entryId, choiceId, pick)` and `splitPickKey(key)`, never by hand.
- What a further pick brings carries its number too, also the choices inside its choices. There is one number only, so let an option be picked
  again on one level: a repeatable option inside a further pick shares its answers with the picks around it.
- When a pick goes, the answers of the later ones move up, so the numbers have no gap. Do not save a number anywhere else.
- Picks of the same entry in different choices share the choices of the entry, as before. To keep them apart, let the plugin make up a choice
  whose key holds the choice it was picked in, and name that key in `choices` of the option state:
  `'demo:gift:echo': { repeatable: true, choices: ['demo:gift:echo#skill-gifts'] }`. That is the key of the first pick, the app adds the numbers
  of the others. It then moves and removes these answers together with their pick. The fixture `charm-loom` shows both ways.
- `validateStep` of the host reports a repeated option that is not `repeatable` as `repeated-option`, for the choices that `options` names in
  `states` or `choices`, and only for a plugin of API `1.61` or later. A repetition that the character already had stays.

## Entries that a choice offers

A pick with `from` also offers entries of content packs, which your plugin cannot name. To lock or suggest them, ask for their ids
(API `1.55`): name `1.55` in `manifest.json` and set `"offeredEntries": true` there. An older server refuses the package otherwise.

`request.offered` of `options` and `validateStep` then has, per choice key, the ids of the entries that the app offers. Load what you need
with `host.entries.get`:

```ts
import type { Entry, OptionLimit, PluginV1 } from '@lorewyrm/plugin-api';

export const options: NonNullable<PluginV1['options']> = ({ character, offered = {} }, host) => {
  const reachOf = new Map<string, unknown>();
  const locksOf = (ids: readonly string[]) =>
    ids.flatMap((id): OptionLimit[] => {
      if (!reachOf.has(id)) {
        reachOf.set(id, host.entries.get<Entry>(id)?.data?.reach ?? 0);
      }
      const reach = Number(reachOf.get(id));
      return reach > (character.values.reach ?? 0) ? [{ options: [id], max: 0, reason: `Needs a reach of ${reach}.` }] : [];
    });
  return { states: Object.fromEntries(Object.entries(offered).map(([key, ids]) => [key, { limits: locksOf(ids) }])) };
};
```

- **Which choices.** Every pick with `from` that the step declares or that an entry of the character opens, with its key. `select-entry` and
  `equipment` steps offer entries without a choice, so they get no list.
- **Which entries.** Those that match `from`, of your pack and of all content packs that the character may use. Entries of a closed book are
  left out, also where the book has its own version of an entry of your pack. What the character already has is still in the list.
- **Order.** Sorted by id, so that app and server send the same list.
- **Choices you build yourself.** The app learns about a pick in the `choices` of your answer only from the answer. When its key is new or its
  `from` differs, it calls `options` once more with the list for it and uses the second answer. There is no third call. `validateStep` gets the lists of the last call.
- **In tests.** A golden case can pass `offered` in its input. `plugin test` fills it for the characters of `migrations/fixtures/`, as if
  every book was open.

A plugin without `offeredEntries` gets no list, and nothing is searched for it. With it, load each entry only once per call, as above:
`host.entries.get` reads it anew each time and counts against the [limits of a call](#limits-of-a-call). Lists of 20 choices with the same 500 entries are 391 KB. On a
development machine the server took 60 ms for a call that loads them all, and 25 ms to check the request.

## Limits of a call

The server limits every call of a plugin:

- **Memory.** The hard limit is 64 MB of allocations per call, the target is 16 MB. The 64 MB are a reserve, not a budget: a call at the limit
  is stopped and the character keeps its old values. A character with several classes at a high level needs far more than a new one.
- **Time.** A call is stopped after 1 second. A busy server takes longer than a development machine.

## Suggest a choice

Since API `1.42` `states` can suggest what to choose, so name `1.42` in `manifest.json`. An older server refuses the package otherwise.

```ts
import type { StepOptions } from '@lorewyrm/plugin-api';

export const states: StepOptions['states'] = {
  'demo:class:warden#scores': {
    suggestion: { selection: { assign: { might: 15, wits: 13, heart: 12 } }, from: 'demo:class:warden' },
    options: { might: { recommended: true } },
  },
};
```

- `suggestion.selection` is what the player takes over with one button, in the shape of the type of the choice: `options` or `entries` of a
  `pick`, `assign` of an `assign`, `spend` of a `budget`, `rolls` with `assign` of a `roll`. Everything can be changed afterwards.
- A suggestion for a `roll` counts only when its `rolls` are the ones the player rolled. It never replaces dice.
- `suggestion.from` is the entry the suggestion belongs to, such as the class. The app shows its name as the player may read it. Without it
  the button names nothing.
- `options.<id>.recommended` marks an option, an entry or a value as important.
- Without `suggestion` there is no button.

An `assign` with `mode: 'add'` in the step of the choice that writes the same values, such as a bonus of a background beside the scores, is
handed out on the tiles of those values. The tiles show the recommendation and the limits of both choices.

## Choices in stat blocks

Since API `1.46` a compendium entry can leave decisions to the game master, such as one of several talents. Name `1.46` in
`manifest.json`. An older server refuses the package otherwise. The hook `statblockChoices` says what there is to choose, and
`readStatblock` gets the picks in `request.choices` and returns the values with them applied.

```ts
import { definePlugin, type StatblockChoice } from '@lorewyrm/plugin-api';

const talent: StatblockChoice = {
  id: 'talent',
  type: 'pick',
  label: { en: 'Talent' },
  count: 1,
  options: [{ id: 'thick-hide', label: { en: 'Thick hide' }, description: { en: 'Armour +1' } }],
};

export default definePlugin({
  deriveStats: (character) => ({ values: character.values }),
  resolveRoll: ({ roll }, host) => ({ type: roll.type, ...host.dice.roll('1d20'), outcome: null }),
  statblockChoices: () => [talent],
  readStatblock: ({ choices }) => {
    const isThick = choices?.['talent']?.options?.includes('thick-hide') ?? false;
    return {
      armour: isThick ? 2 : 1,
      traits: isThick ? 'Thick hide' : 'One talent still to choose.',
    };
  },
});
```

- `choices` holds the picks by choice id, each as `{ options: [...] }`. It is left out while nothing is picked, so show in the text what
  is still open.
- A pick can open another choice: return it from `statblockChoices` once `request.choices` holds the pick.
- The app and the server settle the picks before they call `readStatblock`: they ask `statblockChoices`, drop unknown choices and options
  and everything beyond `count`, and ask again until nothing changes. `readStatblock` only gets picks that are offered, each once.
  `settleStatblockChoices` does the same in your tests.
- Only compendium entries are asked. Stat blocks that a game master writes have no choices.
- Give every choice and every option an id of its own and do not ask for more picks than there are options. The contract check refuses it
  in your golden cases of `statblockChoices`.

## Short descriptions

Since API `1.35` an entry, a variant and a fixed option take a `summary` next to the `description`: plain text per language, at most 300
characters. Popovers, lists and print show it. Without one the app shows the shortened beginning of the description, and the page of an entry
always shows the description.

```json
{ "id": "dnd-2024:item:echo-lantern", "summary": { "en": "Repeats whispers.", "de": "Wiederholt Geflüster." } }
```

- It follows the text like the description: a variant shows only its own `summary`, never the one of the entry, and a locked entry shows none.
- A content pack gives it in every language of the pack, or lists the language in `untranslated`.
- Name `1.35` in `manifest.json` when your plugin uses `summary` or `summaries` anywhere. An older server refuses the package otherwise with a schema error.

## Word forms

A text on the character sheet links the name of an entry. Since API `1.37` an entry and a variant take further forms of that
name, a list of strings per language:

```json
{
  "id": "demo:trait:hooked",
  "wordForms": { "de": ["Widerhakens", "Doppelwiderhaken"] },
  "listForms": { "en": ["Hook"], "de": ["Haken"] }
}
```

- `wordForms`: inflections, compounds and joined words. Texts link them exactly like the name: the whole word, with its
  case, also with the endings `s es e en n`. A form has at least four characters, a stop word never links. A name or an alias
  of the same language always wins over a word form.
- `listForms`: short names, without a comma, a `·` or parentheses, that only count in a list of terms, such as the `properties` of an action, the `notes` of an
  attack, the `subtitle` of a described option or a fact with the format `flags`.
  A line such as `**Components:** V, S` at the head of a description counts too when the entry view has a fact with the format `flags` and that label. A list form wins over an entry with this name. The text is split at commas and `·`, an item without its trailing parentheses has to equal the form. Stop words and
  the four characters do not count there. In running text they never link.
- A form has no white space at its ends and no comma, at most 100 characters and at most 200 forms per language.
- A language without forms has none. There is no fallback to another language: a German form is no form of an English text.
- A variant shows only its own forms, never those of the entry, and a locked entry shows none.
- Plugins do not receive the forms in their rule entries.
- Name `1.37` in `manifest.json` when an entry has forms. An older server refuses the package otherwise with a schema error.

## Rule options and additions

Both need API `1.21`: name it in `manifest.json`. `ownerMayAdd` needs `1.62`, `terms` and `currencies` need `1.65`.

```json
{
  "entries": [],
  "ruleOptions": [
    {
      "id": "rare-tongues",
      "label": { "en": "Allow rare tongues" },
      "description": { "en": "Players may choose the rare tongues." },
      "default": false
    }
  ],
  "additionKinds": [{ "id": "tongue", "label": { "en": "Tongue" }, "from": { "types": ["tongue"] }, "as": "speaker" }]
}
```

### Rule options

A rule option is a switch that a game master sets per campaign. When the pack declares `ruleOptions`, the request of `options` and
`validateStep` has `ruleOptions`: every declared id with the value of the campaign, or its default. A character without a campaign gets the
defaults. `deriveStats` never sees the options, so switching one never changes the sheet of a finished character.

The request of a character that was finished before, or that is on level 2 or above of its creation, also has `kept`, with or without `ruleOptions`: the `choices` it had when the open workflow began, and `entries`, the ids
of the top-level entries it has when the workflow starts, including its earlier picks of the workflow's own choices. In a workflow of the kind
`advance`, `kept.choices` leaves out the choices of that workflow's own steps, because they belong to the former level.

```ts
import type { PluginV1 } from '@lorewyrm/plugin-api';

const rare = ['demo:tongue:heron'];

export const options: NonNullable<PluginV1['options']> = ({ ruleOptions }) => ({
  states: {
    'demo:class:warden#tongues': {
      limits: ruleOptions?.['rare-tongues']
        ? []
        : [{ options: rare, max: 0, sparesKept: true, reason: 'Rare tongues need the permission of the game master.' }],
    },
  },
});
```

A limit with `sparesKept: true` is broken only when more than `max` of its `options` are picked **and** those picks are not all in the kept
ones of the same key, counted with repetitions. For `offer`, the kept ones are `kept.entries`. With `max: 0`, a character that kept `heron`
may keep it, but may not swap it for another one or add a second.

- Set it on a limit that stands for a permission, which a game master can withdraw again. A character then keeps what it already chose.
- Leave it off for a rule that must always hold, such as two choices that exclude each other, or a number that depends on the level.
- Compute `max` from `ruleOptions` when a permission raises a number instead of lifting a limit.

Your own `validateStep` can read `request.kept` for the same purpose.

### Spare a gap

The server checks every step of `create` on every change of a finished character. When a new version of your plugin asks a choice that older
characters never made, `validateStep` must not report it for them, or they could not change anything else:

```ts
import type { PluginV1 } from '@lorewyrm/plugin-api';

export const validateStep: NonNullable<PluginV1['validateStep']> = ({ step, character, kept }) => {
  const isMissing = !character.choices['create#tide'];
  const hadNone = kept && !kept.choices['create#tide'];
  return step === 'person' && isMissing && !hadNone
    ? [{ code: 'missing-choice', choice: 'create#tide', message: 'Choose a birth tide.' }]
    : [];
};
```

`plugin test` checks the characters of `migrations/fixtures/` with `kept` in the same way.

### Additions

An addition is an entry that a finished character receives outside its choices, such as a language learned in play. An addition kind
releases the entries that match `from`, which may also come from a content pack. `as` is the role the character has them in.

In a campaign only the game master adds and removes entries. Set `ownerMayAdd` on a kind that the player of the character fills in too,
such as a found spell. The player then adds entries of this kind, and removes their own entries but none of the game master. A character
without a campaign is changed by its owner, whatever the kind says. Since API `1.62`.

```json
{ "id": "keepsake", "label": { "en": "Keepsake" }, "from": { "types": ["keepsake"] }, "ownerMayAdd": true }
```

The character that a hook gets has them in `additions`, with `id` and `as`:

- `traceEntries` includes them with the source `added`, with what they grant. Use it in `deriveStats` when a granted value counts.
- `meetsPrerequisite` counts them as entries the character has.
- Their own choices are not opened.
- `migrate` does not get them, and what it returns as `additions` is ignored.

### Terms of an addition kind

Set `terms: true` on a kind when it depends on the character, such as a tune a character learns in play. The hook `additionTerms` then
decides for each character whether the kind is offered, which entries are open, which are locked and what each takes. Without `terms` the
kind works as above and the hook is never called for it. Since API `1.65`.

```json
{
  "id": "tune",
  "label": { "en": "Tune" },
  "from": { "types": ["tune"] },
  "ownerMayAdd": true,
  "terms": true,
  "currencies": [
    { "key": "pearls", "label": { "en": "pe" }, "value": 10 },
    { "key": "shells", "label": { "en": "sh" }, "value": 1 }
  ]
}
```

`currencies` are the coins the costs of the kind are paid with, with the same rules as those of [crafting](#crafting). A kind needs them as
soon as a way has a `cost`, and only a kind with `terms` may have them.

The hook gets the character with its `additions` and `play`, the `kind` and up to 100 `entries` of `from` that the character does not have.
`play.inventory` is the inventory of the character, the starting equipment while the player has changed none. With no entries the app asks only whether the
kind is `offered`. An entry that the answer leaves out is not offered.

```ts
import type { AdditionEntryTerms, AdditionWay, PluginV1 } from '@lorewyrm/plugin-api';

export const additionTerms: NonNullable<PluginV1['additionTerms']> = ({ character, entries }, host) => {
  if (!character.entries.some(({ id }) => id === 'my-system:crew:net')) {
    return { offered: false };
  }
  const inventory = Object.entries(character.play?.inventory ?? {});
  const elder: AdditionWay = {
    id: 'elder',
    label: host.localize({ en: 'From a river elder' }),
    cost: { amount: 15, currency: 'shells' },
    days: 3,
  };
  const termsOf = (id: string): AdditionEntryTerms => {
    if (id === 'my-system:tune:flood-chant') {
      return { locked: host.localize({ en: 'Needs level 3.' }) };
    }
    const sheet = inventory.find(([, item]) => 'holds' in item && item.holds === id)?.[0];
    const fromSheet: AdditionWay[] = sheet
      ? [
          {
            id: 'sheet',
            label: host.localize({ en: 'From a tune sheet' }),
            cost: { amount: 4, currency: 'shells' },
            consumes: sheet,
            roll: { label: host.localize({ en: 'Reach check' }), target: 10, loses: ['item'] },
          },
        ]
      : [];
    return { ways: [...fromSheet, elder] };
  };
  return { offered: true, entries: Object.fromEntries(entries.map((id) => [id, termsOf(id)])) };
};
```

- `offered: false` hides the kind from this character. The server refuses it too.
- `locked` shows the entry, but the player cannot choose it. The text says why, localize it yourself.
- `ways` are the ways to get an open entry, at least one. The player chooses one, the app sends back its `id`. One entry can have a way that
  needs an item and a roll and another one that needs neither.
- `cost` is paid from the play values of the currencies, with change as in a shop. Its `currency` is a `key` of the `currencies` of the kind.
- `days` is only shown.
- `consumes` is the id in `play.inventory` of an item that is used up. One piece of it is removed.
- `roll` is a roll the player makes. It succeeds when its total reaches `target`. The entry is added only then. `loses` says what is still
  taken when it fails: `cost`, `item`, both or nothing.

The app shows all of it before the player confirms and asks for the total of the roll. On confirm the server asks the hook again, refuses a
kind that is not offered, a locked entry, an unknown way and a purse that is too small, then takes the money and the item and adds the
entry. `additionOutcome(way, rollTotal)` says what is taken and whether the entry is added.

Add a golden case of `additionTerms`, `plugin test` asks for it.

## Actions

Both parts need API `1.23`: name it in `manifest.json`. Actions are what a character can do, listed with rolls, properties, a short
explanation and limited uses. Return them from `deriveStats`, declare their groups in the sheet, and show them with a field of the widget
`actions` bound to `actions`. A print layout shows them with a part of the kind `actions`. A sheet with `actions` needs no field of the widget
`attacks`.

```json
{
  "entries": [],
  "sheet": {
    "actionGroups": [{ "id": "bonus-action", "label": { "en": "Bonus action" } }],
    "sections": [
      {
        "id": "deeds",
        "label": { "en": "Actions" },
        "fields": [{ "id": "actions", "widget": "actions", "bind": "actions" }]
      }
    ]
  }
}
```

```ts
import type { PluginV1 } from '@lorewyrm/plugin-api';

export const deriveStats: PluginV1['deriveStats'] = (character) => ({
  values: character.values,
  resources: { breath: { max: 3, recharge: 'breather' } },
  actions: [
    {
      id: 'rally',
      label: { en: 'Rally', de: 'Zuruf' },
      group: 'bonus-action',
      description: { en: 'You steady one ally with a calm word.', de: 'Du beruhigst jemanden mit einem Wort.' },
      resource: 'breath',
    },
  ],
});
```

- An action refers to rolls and resources and never repeats them. `rolls` names ids of `describeRolls`, which give attack bonus or difficulty,
  damage and circumstance. `resource` names a key of `resources`, which gives the maximum and the [rests that bring the uses back](#uses-that-a-rest-gives-back). Actions with
  the same resource share their uses. An unknown id is ignored.
- A part of the kind `actions` prints the actions, and [makes room](#print) when they do not fit its block. A limited use is printed as one empty box
  per use, above ten as a number, each with its rests and their amounts. A sheet without a print layout prints the actions in its sections.
- `group` names an id of `sheet.actionGroups`. Their order is the order of the filters. An action without a group, or with an unknown one, is
  listed under Other.
- Without `properties`, the notes of the rolls are shown. `entry` opens the details of an entry.
- The stats are stored once for all languages, so every text has all of them, and is not localized with `host.localize`.
- Game masters and the other players of the campaign also see stored stats and rolls. Do not copy the description of an entry into them. Name the `entry` instead.
- Keep the texts short: one or two sentences. They are stored with every character and read by agents. A label and `properties` have at most
  300 characters, a `description` 1000, and a character at most 100 actions.
- The app may roll `dice` of a described roll itself. So `dice` is exactly what is rolled: with advantage or disadvantage it keeps a die with
  `kh` or `kl`, such as `2d20kl1+5`, and `circumstance` says why.

### General actions, range and marks

These fields need API `1.27`: name it in `manifest.json`. All of them are optional.

```ts
import type { PluginV1 } from '@lorewyrm/plugin-api';

export const deriveStats: PluginV1['deriveStats'] = (character) => ({
  values: character.values,
  actions: [
    {
      id: 'hatchet',
      label: { en: 'Hatchet' },
      range: { en: '20/60 ft.' },
      rolls: ['hatchet'],
      marks: [
        { label: { en: 'Balanced' }, entry: 'demo:feature:balanced' },
        { label: { en: 'Heavy head' }, description: { en: 'A hit also pushes the target back.' } },
      ],
    },
    { id: 'wait', label: { en: 'Wait' }, general: true, description: { en: 'You act later.' } },
  ],
});
```

- `general` marks an action that everybody can do at any time. The sheet lists such actions compactly.
- `range` is a short text, such as `5 ft.` or `20/60 ft.`
- `marks` are at most 20 per action since API `1.64`, 5 before. Name `1.64` in `manifest.json` for more than 5. Each has a `label` and either an `entry` or a `description` of at most 1000 characters, never both.
  Prefer the `entry`: its text follows the rights of the viewer and is not copied into the stats.
  Only a mark with an `entry` on an attack also stands as a star at the name. Every mark is listed among the properties.
- Do not repeat `range` or the labels of `marks` in `properties`.
- `alternative: true` on a roll in `damage` says that it replaces the first damage instead of adding to it, such as a weapon held in both
  hands. Name it with its `label`.

## What a character chose at a use or a feature

Since API `1.64`, a use in `stats.resources` and a row in `stats.entries` take an optional `note`, a short text per language. It says what the
character chose where the name or the text of the row cannot, such as a choice that another entry holds. Name `1.64` in `manifest.json`.

```ts
import type { PluginV1 } from '@lorewyrm/plugin-api';

const note = {
  en: 'Chosen: [Fire hook](entry:demo:tool:fire-hook).',
  de: 'Gewählt: [Feuerhaken](entry:demo:tool:fire-hook).',
};

export const deriveStats: PluginV1['deriveStats'] = (character) => ({
  values: character.values,
  resources: { sparks: { max: 2, note } },
  entries: [{ id: 'demo:feature:ember-eye', note }],
});
```

- `[Name](entry:<system>:<type>:<slug>)` links to an entry, with the syntax of content packs. No other Markdown is read. Write `\[`, `\]` and
  `\\` for those characters in a name.
- A note has at most 1000 characters per language. The host does not translate or complete it, so write the names yourself.
- The sheet shows the note of a use beneath its name, wherever the use stands, and the note of an entry in its row. The rest dialog and the print
  show them as plain text, and the print shortens them where space is short. A print field that lists entries in one line shows only their
  names. The note of an entry from a book that the viewer may not open is not shown.
- `deriveStats` returns the same stats for every language, so give every language you support.

## Uses that a rest gives back

`resources.<key>.recharge` names the rest that gives all uses back. `recharges` (API `1.29`) says more: each rest can have its own
`amount`, a number of uses from 1 or `"all"`. `recharge` is its short form for one rest with `"all"`, so a resource has one of the two.

```json
{
  "values": {},
  "resources": {
    "calls": { "max": 3, "recharges": [{ "rest": "breather", "amount": 1 }, { "rest": "night", "amount": "all" }] }
  }
}
```

- `rest` is not the id of a rest. It is one of the words that `sheet.rests[].recharge` lists, the same as for `recharge`. A word that no
  rest lists is ignored.
- A rest can match several entries, such as a long rest whose `recharge` also lists the word of the short one. Then the greatest amount
  counts, and `"all"` is the greatest. The amounts are never added.
- No more comes back than was used. The sheet names the amounts beside the uses, and a rest with a fixed amount shows what comes back
  before the player confirms it.

A resource is named by `values.<key>.label` of your pack, or by the label of the sheet field that is bound to it. A resource that only a
content pack knows, such as one that `deriveStats` reads from the `data` of its entries, gets its name from `manifest.values` of that
pack (API `1.58`):

```json
{ "values": { "lanternCharges": { "label": { "en": "Lantern charges", "de": "Laternenladungen" } } } }
```

Your name wins over the one of a pack. Your script sees neither, it only gets the keys. See
[content packs](https://github.com/lehmamic/lorewyrm/blob/main/docs/03-content-packs.md#name-values-and-uses).

## Dice that a rest spends

`spend` of a rest in `sheet.rests` lets the player roll dice of one resource to restore another. `spends` (API `1.50`) lists several kinds,
each with a resource of its own, such as d8 and d10. `spend` is its short form for one kind, so a rest has one of the two.

```json
{
  "id": "breather",
  "label": { "en": "Breather" },
  "recharge": ["breather"],
  "spends": [
    { "resource": "tradeDice.d8", "restores": "vitality", "sides": "dieSides.d8", "bonus": "vigour" },
    { "resource": "tradeDice.d10", "restores": "vitality", "sides": "dieSides.d10", "bonus": "vigour" }
  ]
}
```

- Each die restores its roll plus the value `bonus`, at least 1.
- `sides` is the key of a value, so `deriveStats` returns the number of sides.
- The dialog asks for each kind on its own. It leaves out a kind in `spends` whose resource is missing or has the maximum 0, so list all kinds that
  a character can have.
- `plugin test` and the upload refuse the same resource twice in one rest.

## Rolls from the sheet

A value of the sheet has a button that rolls it when its field names one of the character's own rolls of `describeRolls`:

| Widget | Field | The button |
|---|---|---|
| `number`, `stat` | `roll` | Rolls the card |
| `ability` | `roll` | Rolls the ability itself |
| `ability` | `rolls` | Rolls each saving throw and skill in the block |

```json
{ "id": "nerve", "widget": "ability", "bind": "values.nerve", "roll": "check-nerve", "rolls": ["save-nerve"] }
```

- The app never guesses a roll from a key or a number. A value without `roll` or `rolls` stays text, and so does one whose roll is unknown, has no
  `dice` or has a type the app does not roll itself, such as `roll-under`. It rolls `attack`, `check`, `save` and `damage`.
- The button stands in the place of the number when the `modifier` of the roll is that number, and beside it otherwise.
  The score of a `stat` with a `<key>Modifier` always stays. There the button takes the place of that modifier when it is the same
  number.
- `circumstance` of the roll shows its mark at the button. `impossible` removes the button and keeps the reason.
- The result is named after the value. A saving throw of an ability (`type: "save"`) and its own roll are named after the ability, a skill by the
  `label` of the roll, a card by its own label.
- `describeRolls` has to respect `play.overrides`. The app puts a value changed by hand only into the result of `deriveStats`, so a roll that is
  computed from the unchanged value rolls the old bonus.

## Numbers with a sign

`signed` of a field of the widget `number`, `stat`, `resource` or `text` (API `1.51`) shows its number with a sign, such as `+2` for a proficiency bonus. Zero reads `+0`. It counts on the sheet, in the
overviews of a character and on a printed sheet without a layout, also after the player has changed the value. A text stays as it is.

```json
{ "id": "mastery", "widget": "number", "bind": "values.mastery", "edit": "override", "signed": true }
```

A part of a print layout has a `signed` of its own.

## Print

`sheet.print` lays out the printed character sheet: pages of blocks with parts of the kinds `fields`, `ability`, `attacks`, `entries`, `checks`,
`slots`, `spells`, `inventory`, `text` and `actions`. The app prints on A4 or Letter and stretches the layout to the paper. The sheet never has more
pages than `print.pages`. When a list or table does not fit its block, the app takes these steps, each only when the earlier ones were not enough:

1. The block takes empty space of the blocks above and below it.
2. Its text and spacing get smaller, the text never below 6 pt.
3. Descriptions and paragraphs are shortened at a word and end with "…".
4. A note counts the entries that are only in the digital sheet.

So nothing disappears silently. Spell cards are not part of the sheet, and a long spell keeps its extra cards.

A part of the kind `entries` with `"summaries": true` (API `1.35`) prints the [short description](#short-descriptions) after the name of each
entry. It is off by default, because the texts take room.

## Entries in the inventory

`entryViews.<type>` says which data of an entry of this type the app shows. The inventory of the sheet reads it too. API `1.31` adds what
follows, so name it in `manifest.json`.

```json
{
  "entries": [],
  "entryViews": {
    "armor": {
      "groups": [{ "id": "light-armor", "label": { "en": "Light armor" }, "tags": ["light"] }],
      "facts": [
        { "id": "weight", "label": { "en": "Weight (lb.)" }, "path": "weight" },
        {
          "id": "price",
          "label": { "en": "Price" },
          "path": "price",
          "format": "price",
          "currencies": [{ "key": "crown", "label": { "en": "cr" } }]
        }
      ]
    }
  }
}
```

- `groups` names the kind of an entry by its tags: all of `tags` and one of `anyTags`, with at least one of the two lists. The first group
  that matches wins, so put the narrow ones first. `groupOf(view, entry)` reads it. The groups also order the lists of the app, see
  [groups and order of entries](#groups-and-order-of-entries).
- The format `price` reads `{ "amount": 75, "currency": "crown" }` at the path and shows "75 cr". `currencies` names the labels and comes
  only with this format. An unknown currency or another shape shows nothing.
- The fact ids `weight` and `price` are reserved: they fill the columns of these names in the inventory. `weight` is a number with its unit
  in the label.
- The capacity of the inventory is the `max` of its field, such as `values.capacity`.
- An item has one `equipped` for its whole `quantity`. With a quantity above 1, one of them is equipped.

An item can hold an entry, such as a page with a tune written on it. `itemContents` says which items hold what. The first rule whose `items`
match counts, and `label` names the held entry in the inventory. Since API `1.65`.

```json
"itemContents": [{ "items": { "ids": ["my-system:gear:tune-sheet"] }, "holds": { "types": ["tune"] }, "label": { "en": "Tune" } }]
```

The player picks the held entry in the inventory. It is stored as `holds` of the item in `play.inventory`, which the hooks get. The server
refuses an entry that the rule does not allow. `itemContentOf(itemContents, item)` finds the rule of an item, and
`mayHold(itemContents, item, held)` says whether it holds an entry.

## Groups and order of entries

`groups` and `sort` of `entryViews.<type>` state once how entries of a type are listed. It applies to every list of the type in the app:
the options of a choice, adding an item, the compendium and every picker. API `1.40` adds `sort`, so name it in `manifest.json`.

```json
{ "entryViews": { "armor": { "groups": [{ "id": "light-armor", "label": { "en": "Light armor" }, "tags": ["light"] }], "sort": ["cover"] } } }
```

- `sort` is a list of paths into `data`, such as `price.amount`. The numbers there order the entries inside a group, ascending, the first
  path first. An entry without a number at a path comes after the others. Ties and types without `sort` are alphabetical in the shown language.
- A list of several types keeps the order of the types as the list names them. Each type shows its groups in the order of the view, a type
  without `groups` is a section of its own.
- Entries of no group of a type with `groups` come last, together.
- A list whose types have neither `groups` nor `sort` stays alphabetical, and so does one whose filter names no `types`.
- A group your plugin states for the options of one choice wins over the groups of the type. The options inside keep the order of the type.
- `groups` or `sort` also show the facts and badges of the view in each line of these lists, unless `describeOptions` has a `subtitle`.
- The lists of the sheet itself keep your order of `stats.entries` and the player's order of the inventory.
- Content packs fill the groups and the order only through `tags` and `data` of their entries.

`entrySections(items, { entryOf, types, views, compareNames })` computes the sections as the app does.

## Covers of sources

Since API `1.47` a source in the manifest of a content pack takes a `cover`, the name of a picture in `images/`:

```json
{ "id": "almanac", "kind": "book", "name": { "en": "Almanac", "de": "Almanach" }, "license": "proprietary", "cover": "almanac.png" }
```

The app shows it in the compendium, only to who may read the source. Portrait 3:4 is recommended, at most 2 MB.

## Entries outside the default list

Generated variants of one item, such as a sword with each bonus, would bury everything else in the compendium. Mark them with
`unlisted` (API 1.43, so name it in `manifest.json`):

```json
{
  "id": "sample:lantern:orchard-lantern-1",
  "type": "lantern",
  "name": { "en": "Orchard Lantern +1" },
  "unlisted": true,
  "data": { "base": "sample:lantern:orchard-lantern" }
}
```

- The compendium list, the list in the side bar and the cards printed from the list leave the entry out, and so do the counts of the
  types, as long as nothing narrows the list. Choosing a type does not narrow it.
- A search, a filter and every link still show the entry. So do the pickers of the app (adding an item, loot, stat blocks), the
  choices of your plugin and agents.
- It works for entries of the compendium. In `entries` of the plugin's own `pack.json` it changes nothing, they are not in the compendium.
- Let a collective entry lead to its variants: declare `base` as a facet with the `entryType` of the entries and as a relation with
  `reverse`, see [relationships between entries](#relationships-between-entries).

```json
{
  "facets": [{ "type": "lantern", "key": "base", "label": { "en": "Base" }, "entryType": "lantern" }],
  "entryViews": { "lantern": { "relations": [{ "facet": "base", "reverse": { "label": { "en": "Variants" } } }] } }
}
```

## Parts that come from the SRD

The compendium pack in `compendium/` whose main source has the kind `srd` completes the entries of books with the same id. What a book
lacks, such as a picture, a language of a text, `choices`, a `rollTable` or a key of `data`, comes from your pack as a whole. Your plugin always gets the
completed entry and has nothing to do for it.

- An empty list or object counts as missing. An entry names in `omits` (API 1.49) what it leaves out on purpose:
  `"omits": ["data.choices", "image", "description.de"]`.
- Tools that read packs themselves complete them with `completeEntries` of this package.

The rule for authors of packs is in
[the guide for content packs](https://github.com/lehmamic/lorewyrm/blob/main/docs/03-content-packs.md#what-a-book-does-not-have).

## Packs and the order of the inventory

An entry that names `contents` (API 1.36) holds other entries, such as a pack of gear. The player sees the button "Unpack" at it.
It takes one pack out of the inventory and adds its parts, and it can be undone.

```json
{
  "id": "demo:gear:roof-kit",
  "type": "gear",
  "name": { "en": "Roof kit" },
  "contents": [
    { "entry": "demo:gear:rope", "quantity": 2 },
    { "entry": "demo:gear:wick", "quantity": 5 }
  ]
}
```

- `quantity` is what one pack holds. A part the character already carries, without a note of its own, is raised by it.
- A part that is a pack itself is added as a pack. The player unpacks it in a second step.
- A part need not be an entry of your package, a content pack can bring it. While the player may not read a part, the pack cannot be unpacked.
- Refused: contents that name their own entry, or one part twice, also by a former id in `replaces`.
- Name `1.36` in `manifest.json` when an entry has `contents`. An older server refuses the package otherwise with a schema error.
- An item the player already carries is never unpacked for them.

Players order the items of the equipment and of their other possessions themselves. The order is `play.inventoryOrder`, a list of ids of
`play.inventory` with the first on top. Ids that are not carried are ignored, and items it does not name follow in the order of the
inventory. Your plugin need not do anything for it. A `migrate` that renames ids of the inventory renames them in the list as well. One
that leaves the list out changes nothing about it.

## States of items

Players switch a state per item in the inventory, such as charged or bonded. API `1.32` adds it, so name it in `manifest.json`. The app knows no
word for it: everything it shows comes from the plugin.

One field of the sheet with the widget `inventory` declares the state:

```json
{
  "id": "belongings",
  "widget": "inventory",
  "bind": "inventory",
  "itemState": {
    "id": "bonded",
    "label": { "en": "Bonded" },
    "title": { "en": "Bonds" },
    "description": { "en": "A new bond takes a night's rest." },
    "limit": { "resource": "bonds", "reason": { "en": "All your bonds are taken." } },
    "single": { "en": "You cannot bond with two of the same thing." }
  }
}
```

`deriveStats` says which items offer it. It answers `states.<id>` with `true` or `false` for them and leaves the key out for all others. Why this
character cannot switch it on, such as a missing prerequisite, goes into `stateLocks.<id>`, also while the state is on. Only an item with an `entry`
has states.

```ts
import type { Inventory } from '@lorewyrm/plugin-api';

export function withBonds(inventory: Inventory): Inventory {
  return Object.fromEntries(
    Object.entries(inventory).map(([id, item]) => {
      if (!('entry' in item)) {
        return [id, item];
      }
      const states = { bonded: item.states?.bonded === true };
      return [id, { ...item, states, stateLocks: { bonded: { en: 'Needs the drilled Fire hook.' } } }];
    }),
  );
}
```

The number of places is `resources.bonds.max`, so it can depend on the character and an override `bonds.max` counts. Declare `bonds` in `values` for
its label, and list it in `except` of a field with the widget `resource-list`, so that it is not shown as uses to spend.

Who checks what:

- The plugin: which item offers the state, the locks, the number of places and what the state does. It counts no places and no duplicates.
- The app and the server, from the declaration: a state is switched on only if the item offers it and has no lock, at most `limit` items have it and,
  with `single`, only one of the items of an entry. An item with a quantity above 1 counts once, and a missing resource means no places.
- Switching off and removing are always possible. A state stays when a lock or a lost place comes later, the sheet shows the reason.
- Choices, level-ups and migrations check nothing.
- `plugin test` and the upload refuse `itemState` on another widget, a second field with it and a `limit.resource` that `values` does not declare.

## Crafting

Players make items of the compendium while playing. API `1.52` adds it, so name it in `manifest.json`. The app knows no rule for it: without
`crafting` in the pack it shows nothing.

The pack declares which entries the app asks about and which coins pay for the material:

```json
"crafting": {
  "entries": { "types": ["wear", "gear"] },
  "currencies": [
    { "key": "crowns", "label": { "en": "cr" }, "value": 10 },
    { "key": "bits", "label": { "en": "bits" }, "value": 1 }
  ]
}
```

`key` is the value of the character that counts these coins, tracked while playing. `deriveStats` returns it in `values`. `value` is the worth in the smallest unit, as in a shop.

The hook `crafting` gets the character and some of these entries. It answers a recipe for each entry the character can make at all. Leave an
entry out when nobody can make it.

```ts
import type { PluginV1 } from '@lorewyrm/plugin-api';

export const crafting: NonNullable<PluginV1['crafting']> = ({ character, entries }, host) =>
  Object.fromEntries(
    entries
      .filter((id) => id === 'my-system:gear:rope')
      .map((id) => [
        id,
        {
          requirements: [{ text: host.localize({ en: 'At least level 2' }), met: (character.level ?? 1) >= 2 }],
          cost: { amount: 3, currency: 'crowns' },
          days: 5,
          helpers: { pace: [2, 3], note: host.localize({ en: 'Anyone of your party.' }) },
        },
      ]),
  );
```

- `days` is the time of one person alone. `quantity` is the number of pieces the work gives, 1 without it.
- `requirements` are shown with what is met and what is missing. Localize their texts and `note` yourself.
- `cost.currency` is a `key` of `crafting.currencies`.

With `helpers`, others shorten the work. `pace[n-1]` is what one entered day counts with `n` helpers, in days of one person. The length of `pace`
is the most helpers. With `[2, 3]`, one helper doubles the work of a day and two triple it.

Started work is kept in `play.crafting`. It is a snapshot of the recipe: it goes on by its own terms when your rules answer differently later.
The app takes the money, counts the days and puts the item into the inventory. The server does not check the price, players edit play values
freely.

Add a golden case of `crafting`, `plugin test` asks for it.

## Holdings

Characters own a holding with facilities, such as a stronghold or a way station. Facilities take orders, and time passes in turns that the game
master calls. API `1.56` adds it, so name it in `manifest.json`. The app has no name and no rule for it: without `holding` in the pack it shows
nothing.

```json
"holding": {
  "name": { "en": "Way station" },
  "plural": { "en": "Way stations" },
  "facilities": { "types": ["station-room"] },
  "rules": { "types": ["station-rule"] },
  "currencies": [
    { "key": "coins", "label": { "en": "MK" }, "value": 10 },
    { "key": "knots", "label": { "en": "kn" }, "value": 1 }
  ]
}
```

- `facilities` selects the entries a holding can have, `rules` the entries that hold its rules. Both may come from a content pack.
- `currencies` are the values of the character that pay, as in [Crafting](#crafting).

The hook `holding` gets the character and the ids of the `facilities` and `rules` it may use. A rule entry from a book without a license is not
among them. Answer `{}` when the character may not have a holding, so it stays hidden until then.

```ts
import type { PluginV1 } from '@lorewyrm/plugin-api';

export const holding: NonNullable<PluginV1['holding']> = ({ character, facilities, rules }, host) => {
  if (rules.length === 0 || (character.level ?? 1) < 2) {
    return {};
  }
  return {
    holding: {
      turnDays: 7,
      limits: [{ id: 'rooms', label: host.localize({ en: 'Rooms' }), max: 2 }],
      facilities: Object.fromEntries(
        facilities.map((id) => [
          id,
          {
            limit: 'rooms',
            requirements: [{ text: host.localize({ en: 'At least level 2' }), met: true }],
            sizes: [
              { id: 'small', name: { en: 'Small' }, cost: { amount: 5, currency: 'coins' }, days: 7 },
            ],
            orders: [
              {
                id: 'market',
                name: { en: 'Sell at the market' },
                days: 14,
                yields: [{ money: '2d6', currency: 'coins' }],
              },
            ],
          },
        ]),
      ),
      events: ['my-system:table:road-news'],
    },
  };
};
```

- `limits` say how many facilities the holding may have. A facility names the one it counts for in `limit`. `copies` is how often a holding may
  have the same facility, 1 without it.
- `requirements` of a facility or an order are shown with what is met and what is missing. Localize them, every `label`, `description` and `note`
  yourself. The `name` of a size or an order and a `text` it yields are saved with the character, so give them in every language.
- `sizes` go from the smallest to the largest. `days` is the time to build one, 0 when it is there at once. `enlarge` is what it takes from the
  size before. While that runs, the facility works in its old size.
- An order takes `days` and is done with the turn that reaches them. `sizes` limits it to some sizes of the facility. `cost` is paid when it
  starts.
- `yields` go to the character when the order is done: an `entry` into the inventory, `money` into the purse and a `text` into the history. The
  app rolls the dice of `count` and `money`.
- `events` are entries with a [random table](#random-tables). The game master or the player rolls on them once per turn.

Everything is kept in `play.holding`. A running order is a snapshot: it goes on by its own terms when your rules answer differently later. A
facility your hook no longer answers stays, but takes no new orders. In a campaign only a game master calls the next turn, the server checks that.
It does not check prices or limits, players edit play values freely.

Add a golden case of `holding`, `plugin test` asks for it.

## Hazards

A game master puts traps, environmental effects and siege weapons into an encounter. These are compendium entries without a stat block. API `1.60`
adds it, so name it in `manifest.json`. The app knows no type of them: without `hazards` in the pack it offers nothing.

```json
"hazards": { "entryTypes": ["snare", "war-engine"], "hitPoints": "frame.hitPoints" }
```

- `entryTypes` are the types the game master can add.
- `hitPoints` is the path in the data of the entry to its maximum hit points, an integer. An entry without a value there has none.
- Armor class, thresholds and other values are shown by the facts of `entryViews`, as in the compendium.

Hazards do not count towards the difficulty of an encounter. In a fight each one has the initiative that the game master gave it, nobody rolls one.

The hook `hazard` is optional. Without it an entry stands as it is. With it, one entry can change with the levels of the party. The app calls it only
for the types of `entryTypes`, with the entry, the `party` and the `level` that the game master chose.

```ts
import type { PluginV1 } from '@lorewyrm/plugin-api';

export const hazard: NonNullable<PluginV1['hazard']> = ({ data, party, level }) => {
  const highest = Math.max(1, ...party.map((member) => member.level));
  const chosen = level ?? highest;
  const isHard = chosen >= 5;
  return {
    level: isHard ? 5 : 1,
    levels: [
      { min: 1, max: 4 },
      { min: 5, max: 10 },
    ],
    data: { ...data, difficulty: isHard ? 15 : 12 },
  };
};
```

- `data`, `rolls` and `description` take the place of those of the entry, so facts, rolls and the hit points it joins a fight with follow. Leave out what stays.
- `levels` are the ranges the game master may choose from, ascending and without overlap. Choosing one saves its `min`, which the next call gets as
  `level`.
- `level` is the level that counts now. With `levels` it must lie in one of them.
- How the levels of a party combine is up to you.

`description` of the request is in the language of the reader, or in the original language when it is not translated. The app shows the
`description` of the answer as a text in the language of the reader, use `host.localize` for your own texts.

The app reads the maximum hit points once, when the hazard joins the fight, for the level that counts then. A level chosen later changes text, values
and rolls, not the hit points. The game master can change the maximum in the fight.

Add a golden case of `hazard`, `plugin test` asks for it.

## Choices that change at a rest

`changeAt` (API `1.23`) on a choice of the type `pick` names ids of `sheet.rests`. After such a rest the sheet offers to change the choice of a
finished character. At any other time the player can change it too, with a hint that names the rests. The change passes the same
`validateStep` as the creation.

```json
{
  "id": "watchword",
  "type": "pick",
  "count": 1,
  "changeAt": ["breather"],
  "options": [{ "id": "steady" }, { "id": "keen" }]
}
```

`changes` (API `1.28`) says more: each occasion can have its own amount and name the entry that allows it. `changeAt` is its short form
without `count` and `feature`, so a choice has one of the two.

```json
{
  "id": "calls",
  "type": "pick",
  "count": 2,
  "list": "calls",
  "feature": "demo:feature:bell-calls",
  "changes": [{ "at": "breather", "count": 1, "feature": "demo:feature:bell-calls" }, { "at": "night" }],
  "from": { "types": ["spell"] }
}
```

- `at` is the id of a rest of the sheet, or of a workflow of the kind `advance` for a change that happens at a level-up. The same id must not
  be both. Only rests are offered on the sheet, so a choice that changes only at a level-up cannot be changed there.
- At a level-up the server accepts another selection of a choice made before only when (a) a step of that workflow offers it and `at` of one of
  its changes is the workflow, or (b) it is a follow-up: after an accepted change it is offered, and before that change it was not or with another definition,
  or (c) it only gets further picks: a step offers it with a larger `count` than was picked and than it had before the level, for example because
  an entry was taken again. The picks made before stay, and the app locks them, except those that the step closes with a limit of
  `max: 0` without `sparesKept`, for example because a swap took them away.
  Return such choices from `options` of a step, or leave `choices` out of the answer of a step of the kind `choices` to offer every open one.
  Every other earlier choice keeps its selection, also one that is offered because of a new pick alone. The server counts no new picks: show
  the amount with `limits` and refuse too many in `validateStep`.
- A choice that only a level-up offers, stored as `level-up@2#…`, cannot be swapped later.
- `count` is the most new picks on that occasion, shared by all choices of the `list`. When they name different amounts, the most generous one
  counts, and without `count` all picks may change. After a rest the server checks neither the rest nor the amount.
- `feature` on the choice says at which entry of the pack the sheet shows it. Without it, that is the entry that offers the choice. Name it when
  a class stores what one of its features is about.
- Choices with the same `list` are one list for the player, such as cantrips that two entries give. The name counts within a character. The
  ones that offer the same `options` or `from` are one field in a step of the kind `choices` of a workflow and in `Change choices`, with the
  name and the text of the first one, the sum of their counts and where each part comes from. Choices of the same entry with other names, such
  as one per level, are all named. When the choice also names a `feature`, entries of its type that the character gets in a role
  without a choice stand below the choices of the step, not at each of them. The `limits` of each choice count for the whole field. Every pick
  stays stored under its own choice, and goes when the source of that choice goes.
- Since API `1.53` choices of one `list` may offer different `options` or `from`, such as one small and one great knot. Each stays a field of
  its own with only its own options. They share the amount of the list and are changed together in one dialog. New picks are counted per
  field, so an entry that moves to another field is a new pick there. Name `1.53` in `manifest.json`, because an older server refuses the
  package.
- Put `changeAt` or `changes` on a choice of an entry or of a step of the workflow of the kind `create`. The hook `options` may return it too. A
  choice that only another workflow offers cannot be changed on the sheet.
- An optional choice that the player left empty at creation is not offered later and cannot be changed.
- A required `pick` without an answer can be filled in on the sheet of a finished character at any time, marked or not. That happens when a new
  version adds a choice and `validateStep` spares the gap, see [spare a gap](#spare-a-gap). It stands apart from the other choices of its
  `list` until it is filled.
- The options of such a choice can open further choices of the type `pick` or `assign`, but not `roll`, `table` or `budget`, which write values
  of the character. `plugin test` and the upload refuse fixed options that do. An entry picked with `from` that has such a choice of its own is
  not checked: the change is then refused when a player makes it. So do not mark such a choice.
- The server cannot check an occasion that a choice of a content pack names. An unknown one is never offered after a rest and not named in the
  hint.
- A character has to pass `validateStep` of every step of `create`, at every level. A change is refused otherwise.
- `changesOf(choice)` returns both forms as one list.

`plugin test`, `plugin release` and the upload also refuse an action group that is declared twice, an unknown `at`, the same `at` twice, a
`feature` that the pack does not have, and `changes` together with `changeAt`.

## Entries with a level of their own

Since API `1.50` a level-up can decide which entry rises, for rules in which a character has levels in several classes. Declare it on the
workflow of the kind `advance`, and name `1.50` in `manifest.json`. An older server refuses the package otherwise.

```json
{
  "id": "level-up",
  "kind": "advance",
  "label": { "en": "Level up" },
  "entryLevels": {
    "choice": "trade",
    "entries": { "types": ["trade"] },
    "characterLevel": { "types": ["knack"] },
    "later": { "withoutRoles": ["proficiency"], "withoutChoices": ["kit"], "data": "secondTrade" }
  },
  "steps": [
    {
      "id": "trade",
      "kind": "choices",
      "label": { "en": "Trade" },
      "choices": [{ "id": "trade", "type": "pick", "count": 1, "from": { "types": ["trade"] } }]
    }
  ]
}
```

- `choice` is the id of a `pick` of exactly one entry. The step declares it, or the hook `options` returns it.
- `entries` says which entries have a level of their own. It counts how often the entry was picked. The first one also has every level without
  a pick, such as level 1 and the level-ups of a character from before the declaration. An entry that the game master added is the first one
  only while the character has no other.
- `level` of the character stays the level of all of them together. No level of an entry is stored.
- What comes through such an entry follows its level: grants, choices, `progression` on the track `level`, and entries of entries, such as a
  subclass. Everything else follows the level of the character, such as the species or a feat of the background. An entry that comes both ways
  has the higher level.
- `characterLevel` (API `1.63`) says which entries have the level of the character even when a rising entry gives them, such as a feat that a class
  offers. What they give has it too. An entry that also matches `entries` keeps its own level. Name `1.63` in `manifest.json`, an older server
  refuses the package otherwise. Without `characterLevel` such an entry follows the rising one.
- An entry without a level gives nothing, such as a class whose only level was given to another one.
- Picking an entry that the character already has raises it. The character still has it once.

`later` is for each of these entries but the first one, when it gives less or something else:

- `withoutRoles` drops the grants with one of these roles in `as`, and the choices with one in `grantAs`.
- `withoutChoices` drops the choices with these ids.
- `data` names a field in the `data` of the entry, such as `secondTrade` or `levels.later`. Its `grants` and `choices` come in addition, in the
  same form as in an entry. No import checks them, so test them with a golden case. An element without a field that its type requires is left out.

Both lists reach the entry and the steps of its `progression`, not what a chosen option opens. Give a choice in `data` an id of its own: the key of its
answer is `<entry>#<choice>` as well.

In the code, give `traceEntries`, `openChoices` and `characterEntryIds` the declaration as the third argument. Without it, every entry has the level of the character.
These functions are part of your bundle: a new field of the declaration works only after you raise `@lorewyrm/plugin-api` and build the plugin again.

```ts
import { type Entry, type EntryLevels, type PluginV1, traceEntries } from '@lorewyrm/plugin-api';

const levels: EntryLevels = {
  workflow: 'level-up',
  choice: 'trade',
  entries: { types: ['trade'] },
  characterLevel: { types: ['knack'] },
  later: { withoutRoles: ['proficiency'], withoutChoices: ['kit'], data: 'secondTrade' },
};

export const deriveStats: PluginV1['deriveStats'] = (character, host) => {
  const traced = traceEntries(character, (id) => host.entries.get<Entry>(id), levels);
  const smith = traced.find(({ id }) => id === 'demo:trade:smith');
  return { values: { ...character.values, 'level.smith': smith?.level ?? 0 } };
};
```

- `level` of a traced entry is the level it counts with. `entryLevelsOf(pack)` reads the declaration from a pack.
- Before the player has picked an entry, the new level counts for the first one. So let `options` return no choices of the level until
  `level-up#trade` is answered.
- In a running level-up `openChoices` also returns the choices of the picked entry. Another pick closes them again and gives back what they wrote.
- The server checks what it checks for any workflow. Whether a character may take another entry is up to `options` and `validateStep`.

`plugin test`, `plugin release` and the upload refuse `entryLevels` on a workflow of another kind, on two workflows, and with a choice that is no `pick` of one
entry with `from`.

## Start at a higher level

A game master sets the start level of a campaign, and a player without a campaign chooses one. Say up to which level your plugin can create a
character (API `1.57`): name `1.57` in `manifest.json` and set `"maxStartLevel": 10` there. An older server refuses the package otherwise.

The creation then goes through the workflow of the kind `create` and through one of the kind `advance` per level, without a stop. These are
the same level-ups that a finished character makes: same steps, same `level`, same keys such as `level-up@2#trick`, and `kept` in the request.

`character.startLevel` tells `options`, `validateStep` and `deriveStats` the level that the creation goes up to. Use it for what a higher start
gives, such as more starting money or another choice in the equipment step:

```ts
import type { CharacterDraft, PluginV1 } from '@lorewyrm/plugin-api';

const moneyOf = ({ startLevel = 1 }: CharacterDraft) => 10 + 15 * (startLevel - 1);

export const options: NonNullable<PluginV1['options']> = ({ step, character }) =>
  step !== 'gear'
    ? {}
    : {
        shop: {
          entries: { types: ['gear'] },
          price: 'cost',
          currencies: [{ key: 'tk', label: { en: 'tk' }, value: 1 }],
          budget: [{ currency: 'tk', amount: moneyOf(character) }],
        },
      };
```

- **When it is there.** From the first step on, and only above 1. It stays in the finished character and does not change when the character
  rises later, so what depends on it stays the same. The app also keeps it when `migrate` leaves it out.
- **`level` is not `startLevel`.** `level` is the level of the open step, 1 in the workflow `create`.
- **Which level-up.** The app takes the first workflow of the kind `advance` whose `when` fits. When none fits, the creation ends there.
- **Going back.** The player can go back to a lower level and change it. What was chosen above stays, as far as it still fits, and each level is
  checked again.
- **Campaigns above your limit.** The creation goes up to `maxStartLevel`, the rest are level-ups of the finished character.

Without `maxStartLevel` nothing changes: a character of a campaign gets the start level as its `level` in the first draft, and there is no
`startLevel`. `plugin test`, `plugin release` and the upload refuse `maxStartLevel` above 1 without a workflow of the kind `advance`.

## Groups of entries

`deriveStats` can sort the entries of the character into groups, such as class and species features (API `1.28`). A field of the widget
`entries` then shows one group per heading, in the order of `groups`.

```ts
import { type Entry, type PluginV1, traceEntries } from '@lorewyrm/plugin-api';

export const deriveStats: PluginV1['deriveStats'] = (character, host) => ({
  values: character.values,
  groups: [{ id: 'calling', label: { en: 'Calling', de: 'Berufung' } }],
  entries: traceEntries(character, (id) => host.entries.get<Entry>(id)).map(({ id, sources }) => ({
    id,
    ...(sources.some(({ from }) => from.includes(':calling:')) ? { group: 'calling' } : {}),
  })),
});
```

- `stats.entries` replaces the entries the host would trace itself. So list every entry the character has, with its `roles`.
- A `group` that is not in `groups` counts as none.
- Such a field shows for each feature its name, origin, description, the uses of the actions that name it with `entry` and `resource`, and what
  was chosen for it, with a pencil on each choice that can change at a rest. A changeable choice without a shown feature gets a place of its own.
  A field with `facts` and the printed sheet keep the plain list.
- `traceEntries` also says where an entry comes from: `from`, and `step` with `track` and `at` when a step of a progression gave it.

### Groups as tables

With `table` (API `1.33`) a field of the widget `entries` shows each group as a table with rolls, such as the spells of one level. Name
`1.33` in `manifest.json`. Without groups in the stats the field shows the plain list.

```json
{
  "entries": [],
  "sheet": {
    "sections": [
      {
        "id": "calls",
        "label": { "en": "Calls" },
        "fields": [
          {
            "id": "calls",
            "widget": "entries",
            "bind": "entries.call",
            "from": { "types": ["call"] },
            "table": true,
            "roleLabels": { "always": { "en": "always ready" } }
          }
        ]
      }
    ]
  },
  "entryViews": {
    "call": {
      "facts": [{ "id": "castingTime", "label": { "en": "Time" }, "path": "time" }],
      "badges": [{ "id": "held", "label": { "en": "Held" }, "path": "held", "description": { "en": "Ends when you let go." } }]
    }
  }
}
```

- The groups and their order come from `stats.groups`, the order of the rows from `stats.entries`.
- `resources` of a group are keys of `stats.resources`. Their uses stand beside the heading, in this order. Only a field with `table`
  reads them, and an unknown key is ignored. A group with uses but without entries is shown too.
- A roll of `describeRolls` that names the entry with `entry` is rolled from its row. No action is needed for it.
- The facts `castingTime` and `range` of the view of the type fill the columns of the same name.
- `roleLabels` names a role of `stats.entries` beside the origin of an entry.
- A badge with an explanation, either `entry` or `description`, is a mark: it stands at the name, its name stands in the notes and the
  list can be filtered by it. A badge without one is only a word in the notes.

`plugin test`, `plugin release` and the upload refuse `table` on another widget or together with `facts` or `groupLabels`, a second field
with `table`, `roleLabels` without `table` outside of a [section of the area `preview`](#sections-beside-the-steps-of-a-workflow), and a badge with both `entry` and `description`.

## Details of a character

The text fields of a step of kind `text` are stored in `data.details.<id>` of the character. A field with `section` (API `1.30`)
names the sheet section it belongs to. The player changes it there, and the creation groups it under the same heading:

```json
{ "id": "eyes", "label": { "en": "Eyes" }, "section": "body", "maxLength": 80 }
```

The section lists the field with the bind `data.details.<id>`, so the section decides order and label on the sheet, and it can
show values of the rules in between:

```json
{
  "id": "body",
  "label": { "en": "Body" },
  "tab": "background",
  "fields": [
    { "id": "eyes", "widget": "text", "bind": "data.details.eyes", "label": { "en": "Eyes" } },
    { "id": "size", "widget": "text", "bind": "texts.size", "label": { "en": "Size" } },
    { "id": "names", "widget": "aliases", "bind": "aliases", "label": { "en": "Further names" } }
  ]
}
```

- Only fields of the workflow of the kind `create` can be changed on the sheet.
- `multiline` makes a long text, which is edited in place. The other fields of a section are changed together in one dialog.
- A field of the widget `aliases` (API `1.30`) shows the further names of the character. It is always bound to `aliases`.
- `plugin test` and the upload refuse a `section` that the sheet does not have, that does not list the field or that is in the
  header of the sheet, a field with `section` whose id the create workflow has twice, and a widget `aliases` that is bound to
  something else, is in the header or exists twice.
- The print does not change: it shows no further names.

## Choices of a text step

A step of the kind `text` can ask choices besides its fields, declared with `choices` or returned by the hook `options`. The app shows
them above the fields, in the creation and in its summary. Fields are always optional, so what the player must say is a choice without
`optional`, which `validateStep` reports while it is missing. API `1.45` shows them, so name it in `manifest.json`.

```json
{
  "id": "person",
  "kind": "text",
  "label": { "en": "About you" },
  "choices": [
    {
      "id": "tide",
      "type": "pick",
      "count": 1,
      "label": { "en": "Birth tide" },
      "options": [{ "id": "ebb" }, { "id": "flood" }]
    }
  ],
  "fields": [{ "id": "eyes", "label": { "en": "Eye colour" } }]
}
```

## Packages in an equipment step

A choice that the hook `options` returns for a step of the kind `equipment` shows under the name of the entry that declares it, with its
options as cards. The app writes nothing about your rules, it reads the grants of an option:

- A card lists what its option grants: entries with their quantity, coins and the label of a choice inside, and then what was picked for it.
  The `description` stands behind "More about it", or the `summary` where there is no description.
- An option that grants only coins shows its own `summary` or `description`.
- A choice that an option grants is asked inside the card of that option, at any depth. When several options grant it, that is the picked one.
  When the hook does not offer it although its option is picked, the card says "you choose this elsewhere". Leave it out this way when another
  choice answers it. The app does not know which one, or whether it is made.
- Under the packages the app adds up the `currency` grants of the picked options and names what each entry gives. A currency has the label that
  `currencies` of a fact with the format `price` gives it, without one the app shows its id in capitals. What
  the `budget` of the `shop` holds beyond these grants is counted too and labelled as the gold of the start level, or as "other".
- The overview of a workflow lists what the `entries` and `inventory` fields of your sheet show, and those of the sections with the area
  `preview` that the workflow names, with the entry that gives it. An item from the `contents` of a pack that your plugin unpacks names the
  pack. For a character that was finished before, the overview lists only what is new.

## Shop in an equipment step

Since API `1.48` the player can spend the money of the character in a step of the kind `equipment`. The hook `options` returns a `shop` for it, at
most one step of a workflow has one. Name `1.48` in `manifest.json`, an older server refuses the package otherwise:

```json
{
  "entries": { "types": ["goods"] },
  "price": "cost",
  "bundles": { "path": "packs", "count": "count", "price": "cost", "label": "name" },
  "currencies": [
    { "key": "mark", "label": { "en": "M" }, "value": 10 },
    { "key": "knot", "label": { "en": "kn" }, "value": 1 }
  ],
  "budget": [{ "currency": "mark", "amount": 80 }]
}
```

- The app shows the shop when `options` returns one and it finds an entry with a price. Without prices there is no shop.
- An entry is sold when it matches `entries` and has a price `{ amount, currency }` at `price` whose worth is a whole number of at least 0 in the
  smallest unit, in a currency the shop lists.
- `bundles` names a list in the data of an entry, such as `[{ "count": 20, "cost": { "amount": 4, "currency": "knot" }, "name": { "en": "Clay" } }]`.
  Every bundle is an offer of its own beside the price of the entry, `name` tells them apart.
- `value` is the worth of a coin in the smallest one, which has the value 1. Every value divides the next larger one.
- `budget` is the purse: add up all coins the character gained, from packages and elsewhere. The player keeps what is left.
- A purchase is an entry of the character `{ "id": "…", "as": "purchased", "quantity": 40, "bundle": 20 }`. `quantity` counts pieces and is a
  multiple of `bundle`, which only a bundle has. There is one element per id and bundle. No price is stored.
- When the workflow is finished, the server checks that every purchase is sold and that the money suffices. An older plugin without a shop behaves
  as before.

Your plugin has to do the rest:

- Take the money out of the purse and put the purchases into the starting inventory in `deriveStats`. `shopAccount(shop, character, find)` gives
  what is left in the smallest unit and `coinsFor(shop, left)` the coins: those of the budget stay as far as they fit, the rest is change.
  `purchasedRole` is the role of a purchase. Count purchases only once, when you also read other entries of the character.
- Do not offer the same goods for free in `entries` of the step.
- Offer the shop in every workflow whose step can change the money. Without a shop, purchases cannot change.
- Decide whether bought armor counts as worn.

The test kit reports a shop that cannot give change, as `shopErrors` does.

## Random tables

Since API `1.54` an entry can carry a `rollTable`, which the game master rolls in the compendium. Only the game master rolls, and the app
puts the result into the loot of a fight or an NPC.

```json
{
  "id": "demo:table:drawer",
  "type": "table",
  "name": { "en": "Drawer", "de": "Schublade" },
  "rollTable": {
    "dice": "1d100",
    "rows": [
      { "when": { "min": 1, "max": 60 }, "results": [{ "money": "2d6", "times": 10, "currency": { "en": "buttons", "de": "Knöpfe" } }] },
      { "when": { "min": 61, "max": 99 }, "results": [{ "entry": "demo:goods:twine", "count": "1d4" }] },
      { "when": 100, "results": [{ "table": "demo:table:keepsakes", "count": 2 }, { "text": { "en": "A key without a lock" } }] }
    ]
  }
}
```

- `dice` is rolled once, and `when` of a row is a total or a range `{ "min", "max" }` of totals. A row gives all of its `results`.
- A result is a `text`, an `entry` with an optional `count`, `money` or a `table` to roll on, `count` times. A count is a number or dice.
- `money` is dice, `times` multiplies the roll. `currency` is the name as shown, and the money becomes a text in the loot.
- An entry that the reader has not unlocked, or that no installed pack has, shows only its name or its id.
- `plugin build`, `pack validate` and the server refuse rows that leave a total out, give one twice or lie outside the dice, dice above
  100 dice or 1000 sides, a `table` of the same pack that has no `rollTable`, and tables that form a circle. An entry that another pack
  brings only warns.

Name `1.54` in `manifest.json` when you use it, an older server refuses the package otherwise.

## Notes in groups

Since API `1.34` a player can split the notes of a character by topic. The plugin says which groups there are and what they are called: every group
is a field of the widget `notes` with the bind `notes.<id>`.

```json
{ "id": "debtors", "widget": "notes", "bind": "notes.debtors", "label": { "en": "Debtors", "de": "Schuldner" } }
```

- The id is a slug of at most 64 characters, each group stands on the sheet once and needs a `label`. The bind `notes` keeps meaning the one text `play.notes`.
- The texts are Markdown in `play.noteGroups`, by the id of the group, at most 20 000 characters each. `play.notes` takes 50 000 characters.
- The server stores `notes` and `noteGroups` together in at most 70 000 characters, counted as `storedNotesLength(play)` does it: a character outside
  plain ASCII takes six. `noteLimits` holds the three limits.
- When a new version drops a group, its text stays stored. When `migrate` removes or empties a text in `play.noteGroups`, the server puts it back,
  unless the migration wrote it into the notes or into another group.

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

`pack.sheet.header` (API 1.20) puts sections of your sheet into a header above all others: who the character is, the way to the next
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
- No field at `identity` can have `edit`, because the line shows text only. Put a value that can be edited into `core`.

`plugin test`, `plugin release` and the upload refuse a header that breaks these rules.

In a sheet narrower than 800 px with tabs and sections in the area `start`, the app shows the sections of `start` and `side` without
a `tab` in a first tab "Attributes" of its own, and still opens the first tab of the plugin.

### Layout

`header.layout` (API `1.26`) says how the header is composed. Name `1.26` in `manifest.json`. A layout is a valid header on its own.

A layout has 1 to 6 `rows` from top to bottom. A row has 1 to 4 `columns` from left to right. A column has an `id`, a `width` and 1 to 8
`blocks` from top to bottom. The `width` is `narrow`, `normal` (the default) or `wide`.

A block is either `{ "section": "<id>" }` or `{ "part": "<name>" }`:

| Part | What the app draws |
|---|---|
| `avatar` | Picture of the character |
| `name` | Name, "Level up" and the menu |
| `status` | Status and player |
| `rests` | Buttons of the rests |
| `hitPoints` | The card of the places `hitPoints` and `atZero` |

The places keep their meaning, and the layout says where they stand. The section at `identity` is drawn as one line, the one at `progress`
with the bar. Name both as `{ "section": … }` and the card as `{ "part": "hitPoints" }`. Every other section is drawn as usual.

What the layout does not name is missing. Name and menu are always there; without the part `name` they stand on top.

Sections with a `conditions` or `value-list` field have a frame. Those that follow each other in a column share one, with a line between them.

An `avatar` with other blocks in its column stands to their left. When the head has one column, as on a phone, it stands beside the first
of them only, and the others take the full width. It must be the first block there. Alone in a column it stands alone.

`compact` lists the ids of all columns in their order for small screens. A row that does not fit wraps in this order. Without `compact`,
the columns keep the order of the rows.

```json
{
  "header": {
    "identity": "who",
    "hitPoints": "health",
    "layout": {
      "rows": [
        {
          "columns": [
            { "id": "me", "width": "wide", "blocks": [{ "part": "avatar" }, { "part": "name" }, { "section": "who" }] },
            { "id": "life", "blocks": [{ "part": "hitPoints" }, { "part": "rests" }] }
          ]
        },
        { "columns": [{ "id": "values", "blocks": [{ "section": "abilities" }] }] }
      ],
      "compact": ["me", "values", "life"]
    }
  }
}
```

The check refuses a layout that:

- places a section or a part twice, or uses a column `id` twice;
- names a section that is unknown or on a `tab`;
- places the section of `hitPoints` or `atZero` as `{ "section": … }`, or the part `hitPoints` without the place `hitPoints`;
- stands together with `core`, because the layout names those sections itself;
- leaves out a section named at `identity` or `progress`, or the part `hitPoints` while the place `hitPoints` is named;
- has a `compact` that does not name every column exactly once;
- has an `avatar` that is not the first block of its column.

Without a layout, the app arranges the header from the places. The first row has two columns. The wider one holds avatar, name, `identity`,
status, `progress` and rests. The other one holds the hit points. The second row has one column for each `core` section.

## Sections beside the steps of a workflow

A section with the area `preview` (API 1.44) is not on the sheet and not printed. It shows only beside the steps of the workflows that
name it in `preview`, so name `1.44` in `manifest.json`. Use it for what the sheet shows somewhere else, such as skills that stand at
the abilities: the player sees there what the character already has, each entry with its origin.

```json
{ "id": "known", "label": { "en": "Skills" }, "area": "preview", "fields": [{ "id": "skills", "widget": "entries", "bind": "entries.skill" }] }
```

`roleLabels` of an `entries` field names a role of `stats.entries` in its rows, here without `table`.

Such a section has no `tab`, takes no place in the header, is named by the `preview` of a workflow, and no field of a step names it as
its `section`. It has no field with `table` or of the widgets `notes` and `aliases`. `plugin test`, `plugin release` and the upload refuse a plugin that breaks these rules.

## Icons of conditions

`icons` of a `conditions` field (API 1.22) gives a condition an icon, by the id of the condition, next to `levels`. An icon is
either `name`, one of the built-in icons of the app (`IconName` in the schema), or `path`, a shape of your own. A condition without
an icon gets a neutral one.

```json
{
  "widget": "conditions",
  "bind": "conditions",
  "icons": {
    "demo:condition:dazed": { "name": "brain" },
    "demo:condition:snared": { "path": "M4 4l16 16M20 4 4 20" }
  }
}
```

`path` is SVG path data on a grid of 24 x 24, at most 2000 characters. It is drawn like the built-in icons: as a line with round
ends in the text color and not filled, clipped to the grid. So draw outlines, a filled silhouette would look wrong. Bring no SVG
file, markup or color.

`plugin test`, `plugin release` and the upload refuse an unknown name, an icon with both or neither of the two, and invalid path data.

## Group entries and explain values

A field of the widget `entries` shows only the entries that match its `from` (API 1.25), so one section with one field per kind
shows them grouped. `hideEmpty` leaves out a group without an entry, and a section without any content disappears. `except` of a
`value-list` leaves out a value that the sheet shows elsewhere, such as on a card.

A value can name the entry with its rule in `entry` (API 1.25). The sheet shows that rule on hover and focus and opens it on a
click. Without such an entry, or while the sources of the character do not have it, the name is plain text.

In a section with `"layout": "list"`, a `value-list` shows one value per row, and a unit in brackets at the end of its label moves
to the value: "Dusk sight (ft.)" with 60 reads "Dusk sight 60 ft.". The value follows the name directly.

```json
{
  "entries": [{ "id": "demo:rule:dusk-sight", "type": "rule", "name": { "en": "Dusk sight" }, "description": { "en": "See in dim light." } }],
  "values": { "senses.dusk": { "label": { "en": "Dusk sight (ft.)" }, "entry": "demo:rule:dusk-sight" } },
  "sheet": {
    "sections": [
      {
        "id": "senses",
        "label": { "en": "Senses" },
        "area": "start",
        "layout": "list",
        "fields": [
          { "id": "senses", "widget": "value-list", "bind": "values.senses" },
          { "id": "passive", "widget": "value-list", "bind": "values.passive", "except": ["passive.watch"] }
        ]
      },
      {
        "id": "training",
        "label": { "en": "Training" },
        "fields": [
          { "id": "arms", "widget": "entries", "bind": "entries.training", "label": { "en": "Arms" }, "from": { "tags": ["arms"] }, "hideEmpty": true },
          { "id": "tools", "widget": "entries", "bind": "entries.tool", "label": { "en": "Tools" }, "from": { "types": ["tool"] }, "hideEmpty": true }
        ]
      }
    ]
  }
}
```

An entry that matches no field of the sheet is not shown. So group by types and tags that entries of content packs have to carry
too, or an entry of a pack disappears without a message. An entry of a closed book comes without tags, so it is in no group by tag.
A group by type keeps it.

## Relationships between entries

An entry can show what it belongs to and what belongs to it (API 1.39). A relationship is a facet whose values name entries.
Declare two things in `pack.json`: `entryType` on the facet, and `relations` on the view of the type that names the others.

```json
{
  "facets": [{ "type": "song", "key": "choirs", "label": { "en": "Choirs" }, "entryType": "choir" }],
  "entryViews": { "song": { "relations": [{ "facet": "choirs", "reverse": { "label": { "en": "Songs" } } }] } }
}
```

An entry of the compendium then names the others in its data, by whole id or by slug:

```json
{ "id": "demo:song:low-tide", "type": "song", "name": { "en": "Low Tide" }, "data": { "choirs": ["ferry", "demo:choir:lantern"] } }
```

The app then shows:

- On "Low Tide" the choirs with their names, each a link, under "Choirs". `label` of the relation replaces the label of the facet.
- On each of these choirs the songs that name it, under "Songs". Only with `reverse`.
- A filter "Choirs" of the songs with names instead of ids. The list of the type shows the first relation in a column of its own.

A facet without `entryType` can be a relation too, without `reverse`. It shows its values with their labels.

- A slug means an entry of `entryType` in the same rule system. Data that is no such id or slug is not read as a value. A content
  pack whose own facet has such data is rejected.
- Only entries of the compendium take part. An entry that is only in `entries` of the plugin's `pack.json` is not in the
  compendium, so it is neither linked nor counted.
- A reader never sees an entry of a book that is closed to them, not by name, not as a filter value and not in a count. A named
  entry that is missing or removed is left out. A new id in `replaces` keeps the old value working.
- The other direction lists up to 12 entries by name. With more, the app shows their number and a link to the filtered list.

A plugin is refused when:

- a view names a relation twice, or names a facet that `facets` of the same `pack.json` does not declare for its type
- a relation has `reverse` and its facet has no `entryType`
- a facet has both `values` and `entryType`

Name `1.39` in `manifest.json` when you use `entryType` or `relations`, an older app refuses both.

## Names and icons of entry types

`entryTypes` in `pack.json` (API 1.41) says what the app calls the entries of a type, how it marks them and in which order it
shows the types:

```json
{
  "entryTypes": [
    { "type": "song", "name": { "en": "Song" }, "plural": { "en": "Songs" }, "icon": { "name": "wind" } },
    { "type": "choir", "name": { "en": "Choir" }, "plural": { "en": "Choirs" } }
  ]
}
```

- `name` is one entry and `plural` several of them. Give both in every language of the `manifest.json`.
- `icon` is written like an [icon of a condition](#icons-of-conditions): the `name` of a built-in icon or a `path` of your own.
  Without it the app keeps its own icon of the type, or a neutral one.
- The order of the list is the order of the types. A type that is not in it follows, sorted by its id.
- They count for every entry of the system, also for those of content packs. A campaign shows those of its plugin version.

A type without an item keeps the name the app knows for it, or its id written out, such as "Weather sign" for `weather-sign`.
`plugin build` warns about it, and `pack validate --plugin <folder>` does so for a content pack.

A plugin is refused when it declares a type twice or an icon path is no path data. Name `1.41` in `manifest.json` when you use
`entryTypes`, an older app refuses it.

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

Major and minor are the version of the host API: `1.65.x` describes API `1.65`, which `manifest.json` names in `api`. A
minor only adds. A patch changes the package, not the API. Versions under the npm tag `next` are previews that a running
Lorewyrm server may not support yet.
