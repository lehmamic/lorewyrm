import { describe, expect, it } from 'vitest';

import { packReferenceErrors } from './pack-references.ts';
import { findPluginDirectories } from './testing/repository.ts';
import type { SheetField, SheetSection, Workflow } from './v1/schema-types.ts';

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

  it('names a rule option and an addition kind that are declared twice', () => {
    const option = { id: 'rare', label, description: label, default: false };
    const kind = { id: 'tongue', label, from: { ids: ['x:tongue:of-a-content-pack'] } };

    expect(packReferenceErrors({ entries: [], ruleOptions: [option, option], additionKinds: [kind, kind] })).toEqual([
      "rule option 'rare' is declared twice",
      "addition kind 'tongue' is declared twice",
    ]);
    expect(packReferenceErrors({ entries: [], ruleOptions: [option], additionKinds: [kind] })).toEqual([]);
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
