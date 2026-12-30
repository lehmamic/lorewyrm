import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { changeConflictErrors, packReferenceErrors } from './pack-references.ts';
import { findPluginDirectories } from './testing/repository.ts';
import type {
  Choice,
  Entry,
  EntryViewBadge,
  EntryViewFact,
  HeaderBlock,
  HeaderColumn,
  PickChoice,
  PluginPack,
  RestSpend,
  SheetField,
  SheetHeader,
  SheetSection,
  Workflow,
} from './v1/schema-types.ts';

const label = { en: 'Label' };
const field: SheetField = { id: 'str', widget: 'stat', bind: 'values.str' };
const section: SheetSection = { id: 'main', label, fields: [field] };
const workflow: Workflow = { id: 'create', label, kind: 'create', steps: [{ id: 'review', label, kind: 'review' }] };

describe('packReferenceErrors', () => {
  it.each(findPluginDirectories().map((plugin) => [plugin.bundle.manifest.id, plugin] as const))(
    'accepts the pack of %s',
    (_, plugin) => {
      expect(packReferenceErrors(plugin.bundle.pack)).toEqual([]);
    },
  );

  it('names a coin of the crafting that cannot give change', () => {
    const currencies = [{ key: 'crowns', label, value: 10 }];

    expect(packReferenceErrors({ entries: [], crafting: { entries: {}, currencies } })).toEqual([
      'crafting.currencies: no coin has the value 1, give the values in the smallest unit.',
    ]);
  });

  it('names a coin of the holding that cannot give change', () => {
    const currencies = [{ key: 'crowns', label, value: 10 }];

    expect(
      packReferenceErrors({ entries: [], holding: { name: label, plural: label, facilities: {}, currencies } }),
    ).toEqual(['holding.currencies: no coin has the value 1, give the values in the smallest unit.']);
  });

  it('names an entry type that is declared twice and one whose icon is no path data', () => {
    const type = { name: label, plural: label };
    const entryTypes = [
      { ...type, type: 'spell' },
      { ...type, type: 'spell', icon: { name: 'flame' as const } },
      { ...type, type: 'path', icon: { path: 'not a path' } },
      { ...type, type: 'craft', icon: { path: 'M4 4l16 16' } },
    ];

    expect(packReferenceErrors({ entries: [], entryTypes })).toEqual([
      "entry type 'spell' is declared twice",
      "entry type 'path' has an icon that is no valid SVG path data",
    ]);
  });

  it('names the field and the condition of an icon whose path is no path data', () => {
    const conditions: SheetField = {
      id: 'conditions',
      widget: 'conditions',
      bind: 'conditions',
      icons: {
        'x:condition:dazed': { name: 'brain' },
        'x:condition:snared': { path: 'M4 4l16' },
        'x:condition:lost': { path: 'M4 4h16' },
      },
    };

    expect(packReferenceErrors({ entries: [], sheet: { sections: [{ ...section, fields: [conditions] }] } })).toEqual([
      "field 'conditions' of sheet section 'main' has an icon for 'x:condition:snared' that is no valid SVG path data",
    ]);
  });

  it('names an unknown tab, duplicates and a pool roller without a pool', () => {
    expect(
      packReferenceErrors({
        entries: [],
        sheet: {
          tabs: [
            { id: 'a', label },
            { id: 'a', label },
          ],
          sections: [
            { ...section, tab: 'b' },
            { ...section, fields: [{ ...field, widget: 'pool-roller' }] },
          ],
        },
      }),
    ).toEqual([
      "sheet tab 'a' is declared twice",
      "sheet section 'main' is declared twice",
      "sheet section 'main' is on the unknown tab 'b'",
      "field 'str' of sheet section 'main' needs an action of type pool",
    ]);
  });

  const points: SheetField = { id: 'hp', widget: 'hit-points', bind: 'resources.hitPoints' };
  const headerSections: SheetSection[] = [
    {
      id: 'who',
      label,
      fields: [
        { id: 'folk', widget: 'entries', bind: 'entries.folk' },
        { id: 'motto', widget: 'text', bind: 'texts.motto' },
        { id: 'rank', widget: 'number', bind: 'values.rank' },
      ],
    },
    { id: 'growth', label, fields: [{ id: 'xp', widget: 'number', bind: 'values.xp' }] },
    { id: 'health', label, fields: [points, { id: 'dice', widget: 'resource', bind: 'resources.dice' }] },
    { id: 'twin', label, fields: [points, { ...points, id: 'spare' }] },
    { id: 'dying', label, fields: [{ id: 'marks', widget: 'resource-list', bind: 'resources.marks' }] },
    { id: 'more', label, fields: [{ id: 'grit', widget: 'stat', bind: 'values.grit' }] },
    {
      id: 'edited',
      label,
      fields: [
        { id: 'renown', widget: 'number', bind: 'values.renown', edit: 'play' },
        { id: 'grit', widget: 'stat', bind: 'values.grit', edit: 'override' },
        { id: 'rank', widget: 'number', bind: 'values.rank' },
        { id: 'fame', widget: 'number', bind: 'values.fame', edit: 'override' },
      ],
    },
    { id: 'away', label, tab: 'extra', fields: [{ id: 'note', widget: 'markdown', bind: 'texts.note' }] },
  ];
  const headerErrorsOf = (header: SheetHeader) =>
    packReferenceErrors({
      entries: [],
      values: { hitPoints: { label } },
      sheet: { header, tabs: [{ id: 'extra', label }], sections: headerSections },
    });
  const onlyOneField = (id: string) =>
    `sheet section '${id}' is in the sheet header at hitPoints and needs exactly one field of the widget hit-points`;

  it.each<[string, SheetHeader, string[]]>([
    [
      'a header with every place',
      { identity: 'who', progress: 'growth', hitPoints: 'health', atZero: 'dying', core: ['more'] },
      [],
    ],
    ['a header with one place', { core: ['more'] }, []],
    ['an unknown section', { progress: 'gone' }, ["sheet header places the unknown section 'gone'"]],
    ['a section on a tab', { core: ['away'] }, ["sheet section 'away' is in the sheet header and cannot be on a tab"]],
    [
      'a section in two places',
      { progress: 'more', core: ['more'] },
      ["sheet section 'more' is placed twice in the sheet header"],
    ],
    [
      'a section twice in core',
      { core: ['more', 'more'] },
      ["sheet section 'more' is placed twice in the sheet header"],
    ],
    ['hit points without a hit point field', { hitPoints: 'who' }, [onlyOneField('who')]],
    ['hit points with two hit point fields', { hitPoints: 'twin' }, [onlyOneField('twin')]],
    [
      'atZero without hitPoints',
      { atZero: 'dying' },
      ["sheet section 'dying' is in the sheet header at atZero, which needs hitPoints"],
    ],
    [
      'an identity field of an unsuitable widget',
      { identity: 'more' },
      [
        "field 'grit' of sheet section 'more' is in the sheet header at identity, which takes only text, entries and number",
      ],
    ],
    [
      'identity fields that can be edited, one error for each field in their order',
      { identity: 'edited' },
      [
        "field 'renown' of sheet section 'edited' is in the sheet header at identity, which cannot be edited",
        "field 'grit' of sheet section 'edited' is in the sheet header at identity, which takes only text, entries and number",
        "field 'fame' of sheet section 'edited' is in the sheet header at identity, which cannot be edited",
      ],
    ],
    ['fields that can be edited at another place', { core: ['edited'] }, []],
  ])('checks %s', (_, header, errors) => {
    expect(headerErrorsOf(header)).toEqual(errors);
  });

  const column = (id: string, ...blocks: HeaderBlock[]): HeaderColumn => ({ id, blocks });
  const layout = (...columns: HeaderColumn[]): SheetHeader => ({ layout: { rows: [{ columns }] } });
  const card: HeaderBlock = { part: 'hitPoints' };
  const who: HeaderBlock = { section: 'who' };
  const more: HeaderBlock = { section: 'more' };

  it.each<[string, SheetHeader, string[]]>([
    [
      'a layout with sections, parts and places',
      {
        identity: 'who',
        progress: 'growth',
        hitPoints: 'health',
        atZero: 'dying',
        layout: {
          rows: [
            {
              columns: [
                {
                  id: 'me',
                  width: 'wide',
                  blocks: [{ part: 'avatar' }, { part: 'name' }, who, { part: 'status' }, { section: 'growth' }],
                },
                { id: 'life', blocks: [card, { part: 'rests' }] },
              ],
            },
            { columns: [{ id: 'values', width: 'narrow', blocks: [more] }] },
          ],
          compact: ['me', 'values', 'life'],
        },
      },
      [],
    ],
    ['an avatar alone in its column', layout(column('face', { part: 'avatar' })), []],
    [
      'a section twice in the layout',
      layout(column('a', more), column('b', more)),
      ["sheet section 'more' is placed twice in the sheet header layout"],
    ],
    [
      'a part twice in the layout',
      layout(column('a', { part: 'name' }), column('b', { part: 'name' })),
      ["part 'name' is placed twice in the sheet header layout"],
    ],
    ['a column id twice', layout(column('a', more), column('a', who)), ["sheet header column 'a' is declared twice"]],
    [
      'an unknown section in the layout',
      layout(column('a', { section: 'gone' })),
      ["sheet header places the unknown section 'gone'"],
    ],
    [
      'a section on a tab in the layout',
      layout(column('a', { section: 'away' })),
      ["sheet section 'away' is in the sheet header and cannot be on a tab"],
    ],
    [
      'the card placed by its sections',
      {
        hitPoints: 'health',
        atZero: 'dying',
        ...layout(column('a', { section: 'health' }, { section: 'dying' }, card)),
      },
      [
        "sheet section 'health' is in the sheet header at hitPoints, which the layout places as the part hitPoints",
        "sheet section 'dying' is in the sheet header at atZero, which the layout places as the part hitPoints",
      ],
    ],
    [
      'the part hitPoints without the place',
      layout(column('a', card)),
      ['sheet header layout places the part hitPoints, which needs hitPoints'],
    ],
    [
      'core together with a layout',
      { core: ['more'], ...layout(column('a', who)) },
      ['sheet header cannot have core together with layout, which places those sections itself'],
    ],
    [
      'places that the layout leaves out',
      { identity: 'who', progress: 'growth', hitPoints: 'health', ...layout(column('a', more)) },
      [
        "sheet section 'who' is in the sheet header at identity but not in its layout",
        "sheet section 'growth' is in the sheet header at progress but not in its layout",
        "sheet section 'health' is in the sheet header at hitPoints but its layout has no part hitPoints",
      ],
    ],
    ...[['a'], ['a', 'a'], ['a', 'b', 'b'], ['a', 'c'], ['a', 'b', 'c']].map(
      (compact): [string, SheetHeader, string[]] => [
        `compact as ${compact.join()}`,
        { layout: { rows: [{ columns: [column('a', who), column('b', more)] }], compact } },
        ['compact of the sheet header layout must name every column exactly once'],
      ],
    ),
    [
      'an avatar below another block',
      layout(column('a', who, { part: 'avatar' })),
      ["part avatar must be the first block of sheet header column 'a'"],
    ],
    [
      'an avatar that is first and below another block',
      layout(column('a', { part: 'avatar' }, { part: 'name' }, { part: 'avatar' })),
      [
        "part 'avatar' is placed twice in the sheet header layout",
        "part avatar must be the first block of sheet header column 'a'",
      ],
    ],
  ])('checks %s', (_, header, errors) => {
    expect(headerErrorsOf(header)).toEqual(errors);
  });

  it('names print blocks that are declared twice or stand outside their page', () => {
    const block = { id: 'name', x: 0, y: 0, width: 50, height: 50, parts: [{ kind: 'text' as const }] };
    const page = { width: 100, height: 100 };

    expect(
      packReferenceErrors({
        entries: [],
        sheet: {
          sections: [section],
          print: {
            pages: [
              { ...page, blocks: [block, { ...block, id: 'wide', x: 51 }] },
              { ...page, blocks: [block, { ...block, id: 'deep', y: 51 }, { ...block, id: 'edge', x: 50, y: 50 }] },
            ],
          },
        },
      }),
    ).toEqual([
      "print block 'name' is declared twice",
      "print block 'wide' is outside its page",
      "print block 'deep' is outside its page",
    ]);
  });

  it('names duplicate workflows and steps and a second creation', () => {
    expect(
      packReferenceErrors({
        entries: [],
        workflows: [workflow, { ...workflow, steps: [...workflow.steps, ...workflow.steps] }],
      }),
    ).toEqual([
      "workflow 'create' is declared twice",
      "step of workflow 'create' 'review' is declared twice",
      'only one workflow can be of kind create',
    ]);
  });

  it('names duplicate text fields and a preview of an unknown section', () => {
    const details: Workflow['steps'][number] = {
      id: 'details',
      label,
      kind: 'text',
      fields: [
        { id: 'story', label },
        { id: 'story', label },
      ],
    };

    expect(
      packReferenceErrors({
        entries: [],
        sheet: { sections: [section] },
        workflows: [{ ...workflow, steps: [details], preview: ['main', 'gone'] }],
      }),
    ).toEqual([
      "field of step 'details' of workflow 'create' 'story' is declared twice",
      "workflow 'create' previews the unknown sheet section 'gone'",
    ]);
  });

  it('names values that a rest, a workflow or a widget does not know', () => {
    const spend = { resource: 'hitDice', restores: 'hitPoints', sides: 'hitDie', bonus: 'con' };

    expect(
      packReferenceErrors({
        entries: [],
        values: { hitDice: { label }, hitPoints: { label }, con: { label } },
        sheet: {
          sections: [
            {
              ...section,
              fields: [
                { id: 'hit-points', widget: 'hit-points', bind: 'resources.hitPoints' },
                { id: 'luck', widget: 'toggle', bind: 'values.luck' },
                { id: 'experience', widget: 'experience', bind: 'resources.hitPoints' },
              ],
            },
          ],
          rests: [{ id: 'short', label, recharge: ['short'], clears: ['shield'], spend }],
        },
        workflows: [
          {
            ...workflow,
            when: {
              all: [
                { not: { value: 'level', min: 20 } },
                {
                  any: [
                    { value: 'con', min: 1 },
                    { value: 'fame', min: 1 },
                  ],
                },
              ],
            },
          },
        ],
      }),
    ).toEqual([
      "field 'luck' of sheet section 'main' uses the unknown value 'luck'",
      "field 'experience' of sheet section 'main' must be bound to values",
      "rest 'short' uses the unknown value 'shield'",
      "rest 'short' uses the unknown value 'hitDie'",
      "workflow 'create' uses the unknown value 'fame'",
    ]);
  });

  it('names unknown values and a repeated resource in the spends of a rest', () => {
    const kind = (resource: string, sides = 'hitDie') => ({ resource, restores: 'hitPoints', sides, bonus: 'con' });
    const errorsOf = (...spends: RestSpend[]) =>
      packReferenceErrors({
        entries: [],
        values: Object.fromEntries(['oak', 'ash', 'hitPoints', 'hitDie', 'con'].map((key) => [key, { label }])),
        sheet: { sections: [section], rests: [{ id: 'short', label, recharge: ['short'], spends }] },
      });

    expect(errorsOf(kind('oak'), kind('ash'))).toEqual([]);
    expect(errorsOf(kind('oak'), kind('oak', 'gone'))).toEqual([
      "rest 'short' uses the unknown value 'gone'",
      "rest 'short' spends the resource 'oak' twice, name it once in spends",
    ]);
  });

  describe('of entryLevels', () => {
    const entryLevels = { choice: 'class', entries: { types: ['class'] } };
    const levelUp = (id: string, choices: Choice[] = [], kind: Workflow['kind'] = 'advance'): Workflow => ({
      id,
      label,
      kind,
      steps: [{ id: 'gear', label, kind: 'choices', choices }],
      entryLevels,
    });
    const rising: PickChoice & { id: string } = { id: 'class', type: 'pick', count: 1, from: { types: ['class'] } };
    const errorsOf = (...workflows: Workflow[]) => packReferenceErrors({ entries: [], workflows });

    it('accepts one workflow whose steps declare the choice or leave it to the plugin', () => {
      expect(errorsOf(levelUp('grow', [rising]))).toEqual([]);
      expect(errorsOf(levelUp('grow'))).toEqual([]);
    });

    it('names a workflow of another kind and a second one', () => {
      expect(errorsOf(levelUp('grow'), levelUp('free', [], 'custom'))).toEqual([
        "workflow 'free' has entryLevels, which needs the kind advance",
        "workflow 'free' is another workflow with entryLevels, keep it on only one",
      ]);
    });

    it.each<[string, Choice]>([
      ['of another type', { id: 'class', type: 'roll', dice: '1d6', targets: ['might'] }],
      ['with another count', { ...rising, count: 2 }],
      ['without from', { id: 'class', type: 'pick', count: 1, options: [{ id: 'oar' }] }],
    ])('names a choice %s', (_, choice) => {
      expect(errorsOf(levelUp('grow', [choice]))).toEqual([
        "choice 'class' of step 'gear' of workflow 'grow' decides which entry rises, so it must be of the type pick with count 1 and from",
      ]);
    });
  });

  it('names stat block fields that cannot work', () => {
    const option = { id: 'a', label };

    expect(
      packReferenceErrors({
        entries: [],
        statblock: {
          entryTypes: ['monster'],
          fields: [
            { id: 'size', label, widget: 'select', options: [option, option], default: 'b' },
            { id: 'scores', label, widget: 'scores', marks: { id: 'size', label } },
            { id: 'hp', label, widget: 'number', marks: { id: 'saves', label } },
          ],
        },
      }),
    ).toEqual([
      "stat block field 'size' is declared twice",
      "option of stat block field 'size' 'a' is declared twice",
      "stat block field 'size' has the unknown default 'b'",
      "stat block field 'scores' needs options",
      "stat block field 'hp' can only have marks with the widget scores",
    ]);
  });

  it('finds a loot entry type that is declared twice', () => {
    expect(packReferenceErrors({ entries: [], loot: { entryTypes: ['weapon', 'armor'] } })).toEqual([]);
    expect(packReferenceErrors({ entries: [], loot: { entryTypes: ['weapon', 'weapon'] } })).toEqual([
      "loot entry type 'weapon' is declared twice",
    ]);
  });

  it('names what an entry view declares twice and flags without their format', () => {
    const fact = { id: 'range', label, path: 'range' };
    const flags = [{ key: 'verbal', label }];
    const score = { id: 'str', label, score: 'str' };

    expect(
      packReferenceErrors({
        entries: [],
        entryViews: {
          spell: {
            facts: [fact, fact, { ...fact, id: 'parts', format: 'flags' }, { ...fact, id: 'marks', flags }],
            badges: [fact, fact],
            scores: [score, score],
          },
          monster: { facts: [fact, { ...fact, id: 'parts', format: 'flags', flags }] },
        },
      }),
    ).toEqual([
      "fact of the view of 'spell' 'range' is declared twice",
      "badge of the view of 'spell' 'range' is declared twice",
      "score of the view of 'spell' 'str' is declared twice",
      "fact 'parts' of the view of 'spell' needs the format flags and flags together",
      "fact 'marks' of the view of 'spell' needs the format flags and flags together",
    ]);
  });

  it('names a group that is declared twice and a price and currencies without each other', () => {
    const price = { id: 'price', label, path: 'price', format: 'price' };
    const currencies = [{ key: 'crown', label }];
    const group = { id: 'light', label, tags: ['light'] };
    const view = (...facts: object[]) => ({ facts: facts as EntryViewFact[], groups: [group] });

    expect(
      packReferenceErrors({
        entries: [],
        entryViews: {
          armor: { ...view({ ...price, currencies }), groups: [group, group] },
          gear: view(price),
          tool: view({ ...price, format: 'text', currencies }),
        },
      }),
    ).toEqual([
      "group of the view of 'armor' 'light' is declared twice",
      "fact 'price' of the view of 'gear' needs the format price and currencies together",
      "fact 'price' of the view of 'tool' needs the format price and currencies together",
    ]);
    expect(packReferenceErrors({ entries: [], entryViews: { armor: view({ ...price, currencies }) } })).toEqual([]);
  });

  it('names an item state on another widget, a second one and an unknown limit', () => {
    const itemState = { id: 'bonded', label, title: label, limit: { resource: 'bonds', reason: label } };
    const gear: SheetField = { id: 'gear', widget: 'inventory', bind: 'inventory', itemState };
    const errorsOf = (...fields: SheetField[]) =>
      packReferenceErrors({
        entries: [],
        values: { bonds: { label } },
        sheet: { sections: [{ id: 'main', label, fields }] },
      });

    expect(errorsOf(gear)).toEqual([]);
    expect(errorsOf({ ...gear, widget: 'resource-list', bind: 'resources' })).toEqual([
      "field 'gear' of sheet section 'main' has itemState, which only the widget inventory reads: move it to the inventory field",
    ]);
    expect(
      errorsOf(gear, { ...gear, id: 'more', itemState: { ...itemState, limit: { resource: 'knots', reason: label } } }),
    ).toEqual([
      "field 'more' of sheet section 'main' is another field with itemState, keep only one on the sheet",
      "field 'more' of sheet section 'main' limits its item state by the unknown value 'knots': declare it in values",
    ]);
  });

  it('names a rule option and an addition kind that are declared twice', () => {
    const option = { id: 'rare', label, description: label, default: false };
    const kind = { id: 'tongue', label, from: { ids: ['x:tongue:of-a-content-pack'] } };

    expect(packReferenceErrors({ entries: [], ruleOptions: [option, option], additionKinds: [kind, kind] })).toEqual([
      "rule option 'rare' is declared twice",
      "addition kind 'tongue' is declared twice",
    ]);
    expect(packReferenceErrors({ entries: [], ruleOptions: [option], additionKinds: [kind] })).toEqual([]);
  });

  it('names an action group that is declared twice', () => {
    const group = { id: 'deed', label };

    expect(packReferenceErrors({ entries: [], sheet: { sections: [section], actionGroups: [group, group] } })).toEqual([
      "action group 'deed' is declared twice",
    ]);
  });

  const marked = (id: string, rest = 'night'): Choice => ({
    id,
    type: 'pick',
    count: 1,
    changeAt: [rest],
    options: [{ id: 'oar' }],
  });
  const openingWith = (...choices: Choice[]): Choice => ({
    id: 'style',
    type: 'pick',
    count: 1,
    changeAt: ['night'],
    options: [{ id: 'oar', grants: choices.map((choice) => ({ type: 'choice' as const, choice })) }],
  });
  const changeErrorsOf = (entries: Entry[], workflows: Workflow[] = []) =>
    packReferenceErrors({
      entries,
      workflows,
      sheet: { sections: [section], rests: [{ id: 'night', label, recharge: ['night'] }] },
    });
  const entry: Entry = { id: 'x:crew:a', type: 'crew', name: label };
  const stepsOf = (choice: Choice): Workflow['steps'] => [{ id: 'gear', label, kind: 'choices', choices: [choice] }];
  const grow: Workflow = { ...workflow, id: 'grow', kind: 'advance' };

  it('accepts a choice of an entry and of creation that changes at a rest of the sheet', () => {
    expect(
      changeErrorsOf([{ ...entry, choices: [marked('style')] }], [{ ...workflow, steps: stepsOf(marked('style')) }]),
    ).toEqual([]);
  });

  it('names a rest that the sheet does not have, wherever the choice stands', () => {
    expect(
      changeErrorsOf(
        [
          {
            ...entry,
            grants: [{ type: 'choice', choice: marked('granted', 'dawn') }],
            progression: { track: 'level', steps: [{ at: 2, choices: [marked('later', 'dusk')] }] },
          },
        ],
        [{ ...workflow, steps: stepsOf(marked('style', 'noon')) }],
      ),
    ).toEqual([
      "choice 'granted' of entry 'x:crew:a' changes at the unknown rest 'dawn'",
      "choice 'later' of entry 'x:crew:a' changes at the unknown rest 'dusk'",
      "choice 'style' of step 'gear' of workflow 'create' changes at the unknown rest 'noon'",
    ]);
  });

  it('names a marked choice of a workflow that does not create characters', () => {
    expect(
      changeErrorsOf(
        [],
        [
          { id: 'grow', label, kind: 'advance', steps: stepsOf(marked('style')) },
          { id: 'free', label, steps: stepsOf(marked('style')) },
        ],
      ),
    ).toEqual([
      "choice 'style' of step 'gear' of workflow 'grow' changes at a rest, which needs a workflow of the kind create",
      "choice 'style' of step 'gear' of workflow 'free' changes at a rest, which needs a workflow of the kind create",
    ]);
  });

  it('accepts a changeable choice whose options open picks and assignments', () => {
    const assign: Choice = { id: 'share', type: 'assign', targets: ['might'], patterns: [[1]] };

    expect(changeErrorsOf([{ ...entry, choices: [openingWith(marked('grip'), assign)] }])).toEqual([]);
  });

  it('names a changeable choice whose options open a choice that writes values', () => {
    const roll: Choice = { id: 'cast', type: 'roll', dice: '1d6', targets: ['might'] };

    expect(changeErrorsOf([{ ...entry, choices: [openingWith(roll)] }])).toEqual([
      "choice 'style' of entry 'x:crew:a' can change, so its options can only open choices of the type pick or assign",
    ]);
  });

  const listed = (id: string, options: string[], changed: Partial<PickChoice> = {}): Choice => ({
    id,
    type: 'pick',
    count: 1,
    list: 'calls',
    options: options.map((option) => ({ id: option })),
    ...changed,
  });

  it('accepts occasions at a rest and at a level-up with a feature of the pack', () => {
    const changes = [{ at: 'night', count: 1, feature: entry.id }, { at: 'grow' }];
    const choice = listed('style', ['oar'], { feature: entry.id, changes });

    expect(changeErrorsOf([{ ...entry, choices: [choice] }], [grow])).toEqual([]);
  });

  it('names an unknown occasion, a repeated one and one that is a rest and a workflow', () => {
    const changes = [{ at: 'dawn' }, { at: 'create' }, { at: 'night' }, { at: 'night', count: 2 }];

    expect(
      changeErrorsOf(
        [{ ...entry, choices: [listed('style', ['oar'], { changes })] }],
        [
          { ...workflow, steps: stepsOf(listed('other', ['oar'])) },
          { ...grow, id: 'night' },
        ],
      ),
    ).toEqual([
      "choice 'style' of entry 'x:crew:a' names 'night' twice in changes",
      "choice 'style' of entry 'x:crew:a' changes at 'dawn', which is no rest of the sheet and no workflow of the kind advance",
      "choice 'style' of entry 'x:crew:a' changes at 'create', which is no rest of the sheet and no workflow of the kind advance",
      "choice 'style' of entry 'x:crew:a' changes at 'night', which is a rest and a workflow",
    ]);
  });

  it('names changes of a choice outside creation', () => {
    const choice = listed('style', ['oar'], { changes: [{ at: 'grow' }] });

    expect(changeErrorsOf([], [{ ...grow, steps: stepsOf(choice) }])).toEqual([
      "choice 'style' of step 'gear' of workflow 'grow' can change, which needs a workflow of the kind create",
    ]);
  });

  it('names a feature that the pack does not have', () => {
    const changes = [{ at: 'night', feature: 'x:feature:later' }];
    const choice = listed('style', ['oar'], { feature: 'x:feature:gone', changes });

    expect(changeErrorsOf([{ ...entry, choices: [choice] }])).toEqual([
      "choice 'style' of entry 'x:crew:a' names the feature 'x:feature:gone', which the pack does not have",
      "choice 'style' of entry 'x:crew:a' names the feature 'x:feature:later', which the pack does not have",
    ]);
  });

  it('accepts choices of one list with the same and with different options', () => {
    const choices = [listed('first', ['oar', 'pole']), listed('second', ['pole', 'oar']), listed('third', ['oar'])];

    expect(changeErrorsOf([{ ...entry, choices }])).toEqual([]);
  });

  it('explains changes together with changeAt, wherever the choice stands', () => {
    const both = { ...marked('style'), changes: [{ at: 'night' }] };

    expect(changeConflictErrors({ entries: [{ ...entry, choices: [both] }] })).toEqual([
      "choice 'style' has changes and changeAt, use only changes",
    ]);
    expect(changeConflictErrors({ entries: [{ ...entry, choices: [marked('style')] }] })).toEqual([]);
  });

  it('names a facet that is declared twice for the same type', () => {
    expect(
      packReferenceErrors({
        entries: [],
        facets: [
          { type: 'spell', key: 'level', label },
          { type: 'item', key: 'level', label },
          { type: 'spell', key: 'level', label },
        ],
      }),
    ).toEqual(["facet 'spell.level' is declared twice"]);
  });
});

describe('packReferenceErrors of the details of a character', () => {
  const eyes = { id: 'eyes', label, section: 'body' };
  const names: SheetField = { id: 'names', widget: 'aliases', bind: 'aliases' };
  const eyesField: SheetField = { id: 'eyes', widget: 'text', bind: 'data.details.eyes' };
  const body: SheetSection = { id: 'body', label, fields: [eyesField, names] };
  const step = (id: string, fields: Workflow['steps'][number]['fields']): Workflow['steps'][number] => ({
    id,
    label,
    kind: 'text',
    fields,
  });
  const create = (...steps: Workflow['steps']): Workflow => ({ ...workflow, steps });

  function errors({
    sections = [body],
    header,
    steps = [step('details', [eyes])],
  }: {
    sections?: SheetSection[];
    header?: SheetHeader;
    steps?: Workflow['steps'];
  }) {
    return packReferenceErrors({ entries: [], sheet: { sections, header }, workflows: [create(...steps)] });
  }

  const what = "field 'eyes' of step 'details' of workflow 'create'";

  it('accepts a field in a section that lists it, next to the further names', () => {
    expect(errors({})).toEqual([]);
  });

  it('accepts fields without a section that have the same id in two steps', () => {
    const plain = { id: 'note', label };

    expect(errors({ steps: [step('one', [plain]), step('two', [plain])] })).toEqual([]);
  });

  it('names a section the sheet does not have', () => {
    expect(errors({ steps: [step('details', [{ ...eyes, section: 'gone' }])] })).toEqual([
      `${what} names the unknown section 'gone', name a section of the sheet`,
    ]);
  });

  it('names a section that does not list the field', () => {
    expect(errors({ sections: [{ ...body, fields: [names] }] })).toEqual([
      `${what} is in the section 'body', which does not list it: add a field with bind 'data.details.eyes' to that section`,
    ]);
  });

  it('names a section in the sheet header', () => {
    expect(errors({ sections: [{ ...body, fields: [eyesField] }], header: { core: ['body'] } })).toEqual([
      `${what} is in the section 'body', which is in the sheet header: name a section outside the header`,
    ]);
  });

  it('names a section in the area of the header', () => {
    expect(errors({ sections: [{ ...body, area: 'header', fields: [eyesField] }] })).toEqual([
      `${what} is in the section 'body', which is in the sheet header: name a section outside the header`,
    ]);
  });

  const beside = { ...body, area: 'preview' as const, fields: [eyesField] };
  const previewing = (...preview: string[]) =>
    packReferenceErrors({
      entries: [],
      sheet: { sections: [beside] },
      workflows: [{ ...create(), preview }],
    });

  it('accepts a section of the area preview that a workflow previews', () => {
    expect(previewing('body')).toEqual([]);
  });

  it('names a section of the area preview that no workflow previews', () => {
    expect(previewing()).toEqual([
      "sheet section 'body' has the area preview, so name it in the preview of a workflow",
    ]);
  });

  it('names a section of the area preview on a tab and in the header', () => {
    const errors = packReferenceErrors({
      entries: [],
      sheet: { tabs: [{ id: 'extra', label }], sections: [{ ...beside, tab: 'extra' }], header: { core: ['body'] } },
      workflows: [{ ...create(), preview: ['body'] }],
    });

    expect(errors).toContain("sheet section 'body' has the area preview and cannot be on a tab");
    expect(errors).toContain("sheet section 'body' has the area preview and cannot be in the sheet header");
  });

  it('names what a section of the area preview cannot show', () => {
    const fields: [SheetField, ...SheetField[]] = [
      { id: 'journal', widget: 'notes', bind: 'notes' },
      names,
      { id: 'calls', widget: 'entries', bind: 'entries.call', table: true },
    ];
    const errors = packReferenceErrors({
      entries: [],
      sheet: { sections: [{ ...beside, fields }] },
      workflows: [{ ...create(), preview: ['body'] }],
    });

    expect(errors).toEqual([
      "sheet section 'body' has the area preview and cannot have field 'journal' of the widget notes",
      "sheet section 'body' has the area preview and cannot have field 'names' of the widget aliases",
      "sheet section 'body' has the area preview and cannot have field 'calls' with table",
    ]);
  });

  it('accepts role labels in a section of the area preview beside a table on the sheet', () => {
    const calls: SheetField = {
      id: 'calls',
      widget: 'entries',
      bind: 'entries.call',
      roleLabels: { always: label },
    };
    const errors = packReferenceErrors({
      entries: [],
      sheet: {
        sections: [
          { ...beside, fields: [calls] },
          { id: 'main', label, fields: [{ ...calls, table: true }] },
        ],
      },
      workflows: [{ ...create(), preview: ['body'] }],
    });

    expect(errors).toEqual([]);
  });

  it('names a field in a section of the area preview', () => {
    const errors = packReferenceErrors({
      entries: [],
      sheet: { sections: [beside] },
      workflows: [{ ...create(step('details', [eyes])), preview: ['body'] }],
    });

    expect(errors).toEqual([
      `${what} is in the section 'body', which is not on the sheet: name a section of the sheet`,
    ]);
  });

  it('names a field with a section that the create workflow has twice', () => {
    expect(errors({ steps: [step('details', [eyes]), step('more', [{ id: 'eyes', label }])] })).toEqual([
      "field 'eyes' of workflow 'create' has a section and is declared twice, give it an id that no other field of the workflow has",
    ]);
  });

  it('names further names bound to something else', () => {
    expect(errors({ sections: [{ ...body, fields: [eyesField, { ...names, bind: 'data.names' }] }] })).toEqual([
      "field 'names' of sheet section 'body' must be bound to aliases",
    ]);
  });

  it('names further names in the sheet header', () => {
    const who: SheetSection = { id: 'who', label, fields: [names] };

    expect(errors({ sections: [{ ...body, fields: [eyesField] }, who], header: { identity: 'who' } })).toEqual([
      "field 'names' of sheet section 'who' is in the sheet header at identity, which takes only text, entries and number",
      "field 'names' of sheet section 'who' is in the sheet header, which cannot show aliases: move it to a section outside the header",
    ]);
  });

  it('names a second widget of the further names', () => {
    expect(errors({ sections: [body, { id: 'more', label, fields: [names] }] })).toEqual([
      "field 'names' of sheet section 'more' is another field of the widget aliases, keep only one on the sheet",
    ]);
  });
});

describe('packReferenceErrors of the note groups', () => {
  const notes = (id: string, bind: string): SheetField => ({ id, widget: 'notes', bind, label });
  const errors = (...sections: SheetSection[]) => packReferenceErrors({ entries: [], sheet: { sections } });
  const inMain = (...fields: SheetField[]) => ({ ...section, fields });

  it('accepts the notes, each group once and any other bind of the widget', () => {
    const fields = [notes('a', 'notes'), notes('b', 'notes.debtors'), notes('c', 'play.notes'), notes('d', 'notes')];

    expect(errors(inMain(...fields))).toEqual([]);
  });

  it.each(['notes.', 'notes.Debtors', 'notes.salt.routes', `notes.${'a'.repeat(65)}`])(
    'names %s, which has no slug',
    (bind) => {
      expect(errors(inMain(notes('a', bind)))).toEqual([
        `field 'a' of sheet section 'main' is bound to '${bind}': after notes. comes an id of at most 64 lower-case letters, digits and single hyphens`,
      ]);
    },
  );

  it('asks for the label of a note group, not of the plain notes', () => {
    const unnamed = (id: string, bind: string): SheetField => ({ id, widget: 'notes', bind });

    expect(errors(inMain(unnamed('a', 'notes'), unnamed('b', 'notes.debtors')))).toEqual([
      "field 'b' of sheet section 'main' is bound to 'notes.debtors' and has no label, add one that names the note group",
    ]);
  });

  it('names a group that is on the sheet twice', () => {
    const more: SheetSection = { id: 'more', label, fields: [notes('b', 'notes.debtors')] };

    expect(errors(inMain(notes('a', 'notes.debtors')), more)).toEqual([
      "field 'b' of sheet section 'more' is another field bound to 'notes.debtors', keep each note group only once on the sheet",
    ]);
  });
});

describe('packReferenceErrors of a table of entries', () => {
  const table: SheetField = {
    id: 'calls',
    widget: 'entries',
    bind: 'entries.call',
    table: true,
    roleLabels: { always: label },
  };
  const what = "field 'calls' of sheet section 'main'";
  const errors = (...fields: SheetField[]) =>
    packReferenceErrors({ entries: [], sheet: { sections: [{ ...section, fields }] } });

  it('accepts one field with table and role labels', () => {
    expect(errors(table)).toEqual([]);
  });

  it('names table on another widget', () => {
    expect(errors({ ...table, widget: 'attacks' })).toEqual([`${what} has table, which only the widget entries reads`]);
  });

  it('names table together with facts or groupLabels', () => {
    expect(errors({ ...table, facts: 2, groupLabels: { '1': label } })).toEqual([
      `${what} has table, which cannot be used together with facts`,
      `${what} has table, which cannot be used together with groupLabels`,
    ]);
  });

  it('names a second field with table', () => {
    expect(errors(table, { ...table, id: 'more' })).toEqual([
      "field 'more' of sheet section 'main' is another field with table, keep only one on the sheet",
    ]);
  });

  it('names role labels without table', () => {
    expect(errors({ ...table, table: false })).toEqual([
      `${what} has roleLabels, which needs table or a section of the area preview`,
    ]);
  });

  it('accepts a badge explained by a missing entry and names one with both explanations', () => {
    const badge: EntryViewBadge = { id: 'held', label, path: 'held', entry: 'x:rule:gone' };
    const viewErrors = (...badges: EntryViewBadge[]) =>
      packReferenceErrors({ entries: [], entryViews: { call: { badges } } });

    expect(viewErrors(badge)).toEqual([]);
    expect(viewErrors({ ...badge, description: label })).toEqual([
      "badge 'held' of the view of 'call' has entry and description, use only one",
    ]);
  });
});

describe('packReferenceErrors of the contents of an entry', () => {
  const cases = JSON.parse(readFileSync(new URL('../fixtures/contents-cases.json', import.meta.url), 'utf8')) as {
    name: string;
    entries: PluginPack['entries'];
    errors: string[];
  }[];

  it.each(cases)('$name', ({ entries, errors }) => {
    expect(packReferenceErrors({ entries })).toEqual(errors);
  });
});

describe('packReferenceErrors of the relations of entries', () => {
  const facet = { type: 'song', key: 'choirs', label, entryType: 'choir' };
  const viewWith = (
    ...relations: { facet: string; reverse?: { label: typeof label } }[]
  ): PluginPack['entryViews'] => ({
    song: { relations },
  });

  it('accepts a relation with reverse on a facet that names entries', () => {
    const entryViews = viewWith({ facet: 'choirs', reverse: { label } });

    expect(packReferenceErrors({ entries: [], facets: [facet], entryViews })).toEqual([]);
  });

  it('accepts a relation without reverse on any facet', () => {
    const facets = [{ type: 'song', key: 'tide', label }];

    expect(packReferenceErrors({ entries: [], facets, entryViews: viewWith({ facet: 'tide' }) })).toEqual([]);
  });

  it.each([
    [
      'a relation that is declared twice',
      [facet],
      viewWith({ facet: 'choirs' }, { facet: 'choirs' }),
      "relation 'choirs' of the view of 'song' is declared twice",
    ],
    [
      'a relation whose facet belongs to another type',
      [{ ...facet, type: 'dance' }],
      viewWith({ facet: 'choirs' }),
      "relation 'choirs' of the view of 'song' needs the facet 'song.choirs'",
    ],
    [
      'reverse on a facet that names no entries',
      [{ type: 'song', key: 'choirs', label }],
      viewWith({ facet: 'choirs', reverse: { label } }),
      "relation 'choirs' of the view of 'song' has reverse, so its facet needs entryType",
    ],
    [
      'a facet with values and entryType',
      [{ ...facet, values: { ferry: label } }],
      undefined,
      "facet 'song.choirs' has values and entryType, use only one",
    ],
  ])('refuses %s', (_, facets, entryViews, error) => {
    expect(packReferenceErrors({ entries: [], facets, entryViews })).toEqual([error]);
  });
});
