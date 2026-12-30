import { describe, expect, it } from 'vitest';

import type { CharacterDraft, PluginPack, StepOptions, Workflow, WorkflowStep } from '@lorewyrm/plugin-api';

import { partsText, type TextPart } from '../../links/text-part';
import { packFind } from '../../rule-engine/pack-find';
import { alreadyOwned, choiceLines, type SummaryContext, summaryEntryIds, swapOf } from './summary-lines';

const step: WorkflowStep = {
  id: 'story',
  kind: 'choices',
  label: { en: 'Story' },
  choices: [
    {
      id: 'omen',
      type: 'table',
      dice: ['1d2'],
      rows: [
        { when: [1], result: { id: 'demo:omen:storm' } },
        { when: [2], result: { id: 'demo:omen:calm' } },
      ],
    },
    { id: 'crafts', type: 'pick', count: 1, from: { types: ['craft'] } },
  ],
};
const workflow: Workflow = { id: 'create', kind: 'create', label: { en: 'Create' }, steps: [step] };
const pack: PluginPack = { entries: [] };

function idsOf(options: StepOptions, choices: CharacterDraft['choices'] = {}) {
  const context: SummaryContext = {
    workflow,
    character: { systemId: 'demo', values: {}, choices, entries: [] },
    pack,
    find: packFind(() => null, {}),
    localize: (text) => text.en,
    measures: { system: 'metric', text: (text) => text, labelled: (labelled) => labelled },
    additionOriginOf: () => undefined,
  };
  return summaryEntryIds([step], { [step.id]: { options, hasFailed: false } }, context);
}

describe('summaryEntryIds', () => {
  it('asks for what is already owned, by a choice and by the offer', () => {
    const owned = (id: string) => [{ id, label: 'Known', origin: 'Guild' }];

    expect(
      idsOf({
        states: { 'create#crafts': { owned: owned('demo:craft:rope-work') } },
        offer: { owned: owned('demo:item:coat') },
      }),
    ).toEqual(['demo:craft:rope-work', 'demo:item:coat']);
  });

  it('asks for the result of a table, but not for one that is no entry', () => {
    expect(idsOf({}, { 'create#omen': { options: ['demo:omen:storm'] } })).toEqual(['demo:omen:storm']);
    expect(idsOf({}, { 'create#omen': { options: ['plain'] } })).toEqual([]);
  });
});

describe('alreadyOwned', () => {
  it('leaves out what a line of the step already shows as chosen', () => {
    const names: Record<string, string> = { 'demo:craft:rope-work': 'Rope Work' };
    const context: SummaryContext = {
      workflow,
      character: {
        systemId: 'demo',
        values: {},
        choices: { 'create#crafts': { entries: ['demo:craft:rope-work'] } },
        entries: [],
      },
      pack,
      find: packFind((id) => (names[id] ? { id, type: 'craft', name: { en: names[id] } } : null), {}),
      localize: (text) => text.en,
      measures: { system: 'metric', text: (text) => text, labelled: (labelled) => labelled },
      additionOriginOf: () => undefined,
    };
    const owned = ['Rope Work', 'Weaving'].map((label) => ({ id: `owned:${label}`, label, origin: 'Guild' }));
    const options = { states: { 'create#crafts': { owned } } };

    expect(partsText(alreadyOwned(step, { options, hasFailed: false }, context, new Set()))).toBe('Weaving (Guild)');
  });
});

describe('choiceLines', () => {
  it('shows one line per joined list with the picks of every choice', () => {
    const tunes = (id: string) => ({ id, type: 'pick' as const, count: 1, list: 'tunes', label: { en: 'Tunes' } });
    const songs: WorkflowStep = { id: 'songs', kind: 'choices', label: { en: 'Songs' } };
    const options = {
      choices: ['early', 'late'].map((id) => ({ key: `demo:class:keeper#${id}`, choice: tunes(id) })),
    };
    const context: SummaryContext = {
      workflow,
      character: {
        systemId: 'demo',
        values: {},
        choices: {
          'demo:class:keeper#early': { entries: ['demo:song:alder'] },
          'demo:class:keeper#late': { entries: ['demo:song:birch'] },
        },
        entries: [],
      },
      pack,
      find: packFind(() => null, {}),
      localize: (text) => text.en,
      measures: { system: 'metric', text: (text) => text, labelled: (labelled) => labelled },
      additionOriginOf: () => undefined,
    };

    const lines = choiceLines(songs, { options, hasFailed: false }, context);

    expect(lines.map(({ label }) => label)).toEqual(['Tunes']);
    expect(partsText(lines[0]!.text as TextPart[])).toBe('demo:song:alder, demo:song:birch');
  });
});

describe('swapOf', () => {
  const tunes = {
    id: 'tunes',
    type: 'pick' as const,
    count: 2,
    options: ['alder', 'birch', 'cedar'].map((id) => ({ id, label: { en: id } })),
  };
  const members = ['early', 'late'].map((id) => ({ key: `demo:class:keeper#${id}`, choice: tunes }));
  const contextOf = (choices: SummaryContext['character']['choices']): SummaryContext => ({
    workflow,
    character: { systemId: 'demo', values: {}, choices, entries: [] },
    pack,
    find: packFind(() => null, {}),
    localize: (text) => text.en,
    measures: { system: 'metric', text: (text) => text, labelled: (labelled) => labelled },
    additionOriginOf: () => undefined,
  });
  const swapped = (now: string[], before: string[]) => {
    const context: SummaryContext = {
      ...contextOf({ [members[0]!.key]: { options: now.slice(0, 1) }, [members[1]!.key]: { options: now.slice(1) } }),
      kept: { [members[0]!.key]: { options: before.slice(0, 1) }, [members[1]!.key]: { options: before.slice(1) } },
    };
    const swap = swapOf(members, members, context);
    return swap && [partsText(swap.gone), partsText(swap.added)];
  };

  it('names what left the whole list and what came instead', () => {
    expect(swapped(['alder', 'cedar'], ['alder', 'birch'])).toEqual(['birch', 'cedar']);
  });

  it('says nothing for a moved or a further pick', () => {
    expect(swapped(['birch', 'alder'], ['alder', 'birch'])).toBeUndefined();
    expect(swapped(['alder', 'birch'], ['alder'])).toBeUndefined();
  });

  it('names one of two picks of the same option', () => {
    expect(swapped(['alder', 'birch'], ['alder', 'alder'])).toEqual(['alder', 'birch']);
    expect(swapped(['alder', 'alder'], ['alder', 'birch'])).toEqual(['birch', 'alder']);
  });

  it.each([
    { list: 'tunes', swap: undefined },
    { list: undefined, swap: ['alder', 'birch'] },
  ])('names a pick that moved to another choice only without a shared list ($list)', ({ list, swap }) => {
    const [early, late] = members.map(({ key }) => ({ key, choice: { ...tunes, list, options: undefined } }));
    const context: SummaryContext = {
      ...contextOf({ [early!.key]: { entries: ['birch'] }, [late!.key]: { entries: ['alder'] } }),
      kept: { [early!.key]: { entries: ['alder'] } },
    };

    const found = swapOf([early!], [early!, late!], context);

    expect(found && [partsText(found.gone), partsText(found.added)]).toEqual(swap);
  });
});
