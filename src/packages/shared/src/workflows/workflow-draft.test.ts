import { describe, expect, it } from 'vitest';

import type { CharacterDraft, Entry, PluginPack } from '@lorewyrm/plugin-api';

import draftCases from '../../../plugin-api/fixtures/draft-cases.json';
import { packFind } from '../rule-engine/pack-find';
import {
  lockedChanges,
  reduceWithEntries,
  type WorkflowDraftAction,
  workflowDraftReducer,
  type WorkflowDraftState,
} from './workflow-draft';

const start: WorkflowDraftState = {
  stepId: 'class',
  name: '',
  character: { systemId: 'demo', values: { edge: 1 }, choices: {}, entries: [] },
  startValues: { edge: 1 },
};
const run = (...actions: WorkflowDraftAction[]) => actions.reduce(workflowDraftReducer, start);

describe('workflowDraftReducer', () => {
  it('drops the choices of a replaced entry and keeps the others', () => {
    const { character } = run(
      { type: 'selectEntry', entryId: 'demo:class:fighter', replaces: [] },
      { type: 'choose', key: 'demo:class:fighter#skills', selection: { entries: ['demo:skill:athletics'] } },
      { type: 'choose', key: 'demo:background:soldier#tool', selection: { options: ['dice'] } },
      { type: 'selectEntry', entryId: 'demo:class:wizard', replaces: ['demo:class:fighter'] },
    );

    expect(character.entries).toEqual([{ id: 'demo:class:wizard' }]);
    expect(Object.keys(character.choices)).toEqual(['demo:background:soldier#tool']);
  });

  it('keeps everything when the same entry is chosen again', () => {
    const chosen = run({ type: 'selectEntry', entryId: 'demo:class:fighter', replaces: [] });

    expect(
      workflowDraftReducer(chosen, {
        type: 'selectEntry',
        entryId: 'demo:class:fighter',
        replaces: ['demo:class:fighter'],
      }),
    ).toBe(chosen);
  });

  it('resets the values a removed entry wrote', () => {
    const { character } = run(
      { type: 'toggleEntry', entryId: 'demo:metatype:elf' },
      { type: 'choose', key: 'demo:metatype:elf#points', selection: { spend: { edge: 3 } }, values: { edge: 4 } },
      {
        type: 'choose',
        key: 'demo:metatype:elf#luck',
        selection: { rolls: [5], assign: { luck: 5 } },
        values: { luck: 5 },
      },
      { type: 'toggleEntry', entryId: 'demo:metatype:elf' },
    );

    expect(character.values).toEqual({ edge: 1 });
    expect(character.choices).toEqual({});
  });

  it('takes back a value that is no longer assigned', () => {
    const { character } = run(
      { type: 'choose', key: 'a#rolls', selection: { rolls: [9, 7], assign: { str: 9 } }, values: { str: 9 } },
      { type: 'choose', key: 'a#rolls', selection: { rolls: [9, 7], assign: { dex: 9 } }, values: { dex: 9 } },
    );

    expect(character.values).toEqual({ edge: 1, dex: 9 });
  });

  it('equips and unequips an entry', () => {
    const equipped = run(
      { type: 'toggleEntry', entryId: 'demo:armor:mail' },
      { type: 'toggleEquipped', entryId: 'demo:armor:mail' },
    );
    expect(equipped.character.entries).toEqual([{ id: 'demo:armor:mail', as: 'equipped' }]);

    const unequipped = workflowDraftReducer(equipped, { type: 'toggleEquipped', entryId: 'demo:armor:mail' });
    expect(unequipped.character.entries).toEqual([{ id: 'demo:armor:mail' }]);
  });

  it('clears a value and a choice', () => {
    const { character } = run(
      { type: 'setValues', values: { str: 12, edge: null } },
      { type: 'choose', key: 'a#b', selection: { options: ['x'] } },
      { type: 'choose', key: 'a#b', selection: null },
    );

    expect(character.values).toEqual({ str: 12 });
    expect(character.choices).toEqual({});
  });

  it('drops the named choices with the values they wrote', () => {
    const { character } = run(
      { type: 'choose', key: 'create#method', selection: { options: ['roll'] } },
      {
        type: 'choose',
        key: 'create#rolls',
        selection: { rolls: [5], assign: { edge: 5, luck: 5 } },
        values: { edge: 5, luck: 5 },
      },
      { type: 'choose', key: 'create#method', selection: { options: ['array'] }, drops: ['create#rolls'] },
    );

    expect(character.choices).toEqual({ 'create#method': { options: ['array'] } });
    expect(character.values).toEqual({ edge: 1 });
  });

  it('writes and clears a detail and keeps the other data', () => {
    const state = { ...start, character: { ...start.character, data: { notes: 'kept' } } };
    const written = workflowDraftReducer(state, { type: 'setDetail', field: 'appearance', text: 'Tall' });
    expect(written.character.data).toEqual({ notes: 'kept', details: { appearance: 'Tall' } });

    const cleared = workflowDraftReducer(written, { type: 'setDetail', field: 'appearance', text: '' });
    expect(cleared.character.data).toEqual({ notes: 'kept', details: {} });
  });
});

describe('reduceWithEntries', () => {
  const entry = (id: string, rest: Partial<Entry> = {}): Entry => ({ id, type: 'feat', name: { en: id }, ...rest });
  const entries = [
    entry('demo:background:keeper', { grants: [{ type: 'entry', entry: 'demo:feat:lucky' }] }),
    entry('demo:species:elf', {
      choices: [{ id: 'talent', type: 'pick', count: 1, from: { types: ['feat'] } }],
    }),
    entry('demo:feat:lucky'),
    entry('demo:feat:tough'),
  ];
  const find = packFind((id: string) => entries.find((candidate) => candidate.id === id) ?? null, {});
  const chosen: WorkflowDraftState = {
    ...start,
    character: {
      ...start.character,
      entries: [{ id: 'demo:background:keeper' }, { id: 'demo:species:elf' }],
      choices: {
        'demo:species:elf#talent': { entries: ['demo:feat:tough'] },
        'demo:feat:lucky#charm': { options: ['coin'] },
        'demo:feat:tough#armor': { options: ['leather'] },
        'create#x': { options: ['kept'] },
      },
    },
  };

  it('drops the choices of entries that left with the replaced one', () => {
    const { character } = reduceWithEntries(
      chosen,
      { type: 'selectEntry', entryId: 'demo:background:sailor', replaces: ['demo:background:keeper'] },
      find,
    );

    expect(Object.keys(character.choices)).toEqual(['demo:species:elf#talent', 'demo:feat:tough#armor', 'create#x']);
  });

  it('drops the choices of a feat that is picked no more', () => {
    const { character } = reduceWithEntries(
      chosen,
      { type: 'choose', key: 'demo:species:elf#talent', selection: { entries: ['demo:feat:lucky'] } },
      find,
    );

    expect(Object.keys(character.choices).sort()).toEqual([
      'create#x',
      'demo:feat:lucky#charm',
      'demo:species:elf#talent',
    ]);
  });

  it('does not miss the answer of an option that is picked again in a joined list', () => {
    const more = { id: 'more', type: 'pick' as const, count: 1, options: [{ id: 'z' }] };
    const options = [{ id: 'x', grants: [{ type: 'choice' as const, choice: more }] }, { id: 'y' }];
    const members = ['one', 'two'].map((id) => ({
      key: `create#${id}`,
      step: { id: 'songs', kind: 'choices' as const, label: { en: 'Songs' } },
      choice: { id, type: 'pick' as const, count: 1, options },
    }));
    const former = { 'create#one': { options: ['x'] }, 'create#more': { options: ['z'] } };
    const choose = (state: WorkflowDraftState, picks: string[]) =>
      reduceWithEntries(
        state,
        { type: 'choose', key: 'create#one', selection: { options: picks }, joined: { members, former } },
        find,
      );

    const without = choose({ ...start, character: { ...start.character, choices: former } }, []);
    const again = choose(without, ['x']);

    expect(without.character.choices).toEqual({});
    expect(again.character.choices).toEqual(former);
    expect(again.fallen ?? {}).toEqual({});
  });

  describe('choices without an owner', () => {
    const known = [
      entry('demo:background:revoked'),
      entry('demo:background:sailor', { grants: [{ type: 'entry', entry: 'demo:feat:tough' }] }),
      entry('demo:class:mage', {
        choices: [{ id: 'talent', type: 'pick', count: 1, from: { types: ['feat'] } }],
      }),
      entry('demo:feat:nested', {
        choices: [{ id: 'more', type: 'pick', count: 1, from: { types: ['feat'] } }],
      }),
      entry('demo:feat:lucky'),
      entry('demo:feat:tough'),
    ];
    const findIn = (...missing: string[]) =>
      packFind((id) => (missing.includes(id) ? null : (known.find((candidate) => candidate.id === id) ?? null)), {});
    const revoked: WorkflowDraftState = {
      ...start,
      character: {
        ...start.character,
        entries: [{ id: 'demo:background:revoked' }, { id: 'demo:class:mage' }],
        choices: {
          'create#languages': { entries: ['demo:feat:lucky'] },
          'demo:class:mage#talent': { entries: ['demo:feat:lucky'] },
          'demo:feat:lucky#charm': { options: ['coin'] },
          'demo:feat:booked#cantrips': { entries: ['demo:feat:nested'] },
          'demo:feat:nested#more': { entries: ['demo:feat:tough'] },
        },
      },
    };
    const replace = {
      type: 'selectEntry',
      entryId: 'demo:background:sailor',
      replaces: ['demo:background:revoked'],
    } as const;
    const kept = ['create#languages', 'demo:class:mage#talent', 'demo:feat:lucky#charm'];

    it('drops the picks that came with a locked entry once it is replaced', () => {
      const { character } = reduceWithEntries(revoked, replace, findIn());

      expect(Object.keys(character.choices)).toEqual(kept);
    });

    it('drops the choices of an entry a dropped pick had chosen', () => {
      const state = {
        ...revoked,
        character: {
          ...revoked.character,
          choices: {
            'demo:feat:nested#more': { entries: ['demo:feat:tough'] },
            'demo:feat:tough#armor': { options: ['leather'] },
            'demo:class:mage#talent': { entries: ['demo:feat:nested'] },
          },
        },
      };
      const { character } = reduceWithEntries(
        state,
        { type: 'choose', key: 'demo:class:mage#talent', selection: null },
        findIn(),
      );

      expect(character.choices).toEqual({});
    });

    it('waits for entries that are still loading and cleans up when they are known', () => {
      const waiting = reduceWithEntries(revoked, replace, findIn('demo:feat:tough'));
      expect(Object.keys(waiting.character.choices)).toEqual(Object.keys(revoked.character.choices));
      expect(reduceWithEntries(waiting, { type: 'cleanUp' }, findIn('demo:feat:tough')).character.choices).toEqual(
        waiting.character.choices,
      );

      const { character } = reduceWithEntries(waiting, { type: 'cleanUp' }, findIn());
      expect(Object.keys(character.choices)).toEqual(kept);
    });

    it('keeps the picks of a locked entry as long as nothing was changed', () => {
      expect(reduceWithEntries(revoked, { type: 'cleanUp' }, findIn())).toBe(revoked);
      expect(reduceWithEntries(revoked, { type: 'rename', name: 'Mira' }, findIn()).character).toBe(revoked.character);
    });

    it('resets the values a dropped choice wrote', () => {
      const state = {
        ...revoked,
        character: {
          ...revoked.character,
          values: { edge: 4 },
          choices: { 'demo:feat:booked#points': { spend: { edge: 3 } } },
        },
      };

      expect(reduceWithEntries(state, replace, findIn()).character.values).toEqual({ edge: 1 });
    });
  });
});

describe('choices of a replaced entry', () => {
  const pickFeat = { id: 'talent', type: 'pick', count: 1, from: { types: ['feat'] as string[] } } as const;
  const known: Entry[] = [
    { id: 'demo:class:a', type: 'class', name: { en: 'A' }, choices: [pickFeat] },
    { id: 'demo:class:b', type: 'class', name: { en: 'B' }, choices: [pickFeat] },
    { id: 'demo:feat:nested', type: 'feat', name: { en: 'Nested' } },
  ];
  const find = packFind((id: string) => known.find((candidate) => candidate.id === id) ?? null, {});
  const play = (from: WorkflowDraftState, ...actions: WorkflowDraftAction[]) =>
    actions.reduce((state, action) => reduceWithEntries(state, action, find), from);
  const toB = { type: 'selectEntry', entryId: 'demo:class:b', replaces: ['demo:class:a'] } as const;
  const toA = { type: 'selectEntry', entryId: 'demo:class:a', replaces: ['demo:class:b'] } as const;
  const ofA = play(
    start,
    { type: 'selectEntry', entryId: 'demo:class:a', replaces: [] },
    { type: 'choose', key: 'demo:class:a#talent', selection: { entries: ['demo:feat:nested'] } },
    { type: 'choose', key: 'demo:feat:nested#more', selection: { options: ['coin'] } },
    { type: 'choose', key: 'demo:class:a#points', selection: { spend: { edge: 3 } }, values: { edge: 4 } },
  );

  it('are gone with another entry and come back with their values', () => {
    const other = play(ofA, toB);
    expect(other.character.choices).toEqual({});
    expect(other.character.values).toEqual({ edge: 1 });

    const back = play(other, toA);
    expect(back.character.choices).toEqual(ofA.character.choices);
    expect(back.character.values).toEqual({ edge: 4 });
  });

  it('notes what fell away with the entry until it is chosen again or was told', () => {
    const other = play(ofA, toB);
    expect(Object.keys(other.fallen ?? {})).toEqual(Object.keys(ofA.character.choices));

    expect(play(other, toA).fallen).toEqual({});
    const told = play(other, { type: 'forgetFallen', keys: ['demo:class:a#talent'] });
    expect(Object.keys(told.fallen ?? {})).not.toContain('demo:class:a#talent');
  });

  it('does not note what the player takes back', () => {
    const state = play(ofA, { type: 'choose', key: 'demo:class:a#points', selection: null });

    expect(state.fallen ?? {}).toEqual({});
  });

  it('keeps what the other entry chose for the way back to it', () => {
    const changed = play(ofA, toB, {
      type: 'choose',
      key: 'demo:class:b#talent',
      selection: { entries: ['demo:feat:nested'] },
    });

    const back = play(changed, toA);
    expect(back.character.choices).toEqual(ofA.character.choices);
    expect(play(back, toB).character.choices).toEqual(changed.character.choices);
  });

  it('never overwrites a choice made in between', () => {
    const state = play(
      { ...ofA, character: { ...ofA.character, choices: { 'create#x': { spend: { edge: 1 } } } } },
      toB,
      { type: 'choose', key: 'create#x', selection: { spend: { edge: 2 } }, values: { edge: 3 } },
    );
    const shelf = { 'demo:class:a': { choices: { 'create#x': { spend: { edge: 5 } } }, values: { edge: 6 } } };

    const back = play({ ...state, shelf }, toA);
    expect(back.character.choices['create#x']).toEqual({ spend: { edge: 2 } });
    expect(back.character.values).toEqual({ edge: 3 });
  });

  it('come back also when they fell away only after an entry had loaded', () => {
    const chosen = {
      ...ofA,
      character: {
        ...ofA.character,
        choices: { ...ofA.character.choices, 'demo:feat:nested#more': { spend: { edge: 2 } } },
        values: { edge: 3 },
      },
    };
    const early = reduceWithEntries(
      chosen,
      toB,
      packFind(() => null, {}),
    );
    expect(early.isCleanupPending).toBe(true);

    const cleaned = play(early, { type: 'cleanUp' });
    expect(cleaned.character.choices).toEqual({});
    const back = play(cleaned, toA);
    expect(back.character.choices).toEqual(chosen.character.choices);
    expect(back.character.values).toEqual({ edge: 3 });
  });

  it('drops what comes back for an entry the character no longer has', () => {
    const state = play(ofA, toB);
    const shelf = { 'demo:class:a': { choices: { 'demo:feat:nested#more': { options: ['coin'] } }, values: {} } };

    expect(play({ ...state, shelf }, toA).character.choices).toEqual({});
  });
});

describe('bought things', () => {
  const rope = 'demo:gear:rope';
  const free = { id: rope };
  const two = { id: rope, as: 'purchased', quantity: 2 };
  const clay = { id: 'demo:gear:pellets', as: 'purchased', quantity: 40, bundle: 20 };
  const iron = { id: 'demo:gear:pellets', as: 'purchased', quantity: 10, bundle: 10 };
  const having = (...entries: WorkflowDraftState['character']['entries']): WorkflowDraftState => ({
    ...start,
    character: { ...start.character, entries },
  });
  const after = (state: WorkflowDraftState, ...actions: WorkflowDraftAction[]) =>
    actions.reduce(
      (current, action) =>
        reduceWithEntries(
          current,
          action,
          packFind(() => null, {}),
        ),
      state,
    ).character.entries;

  it('keeps one element for each entry and bundle, and drops it at 0', () => {
    const buy = (bundle: number, quantity: number) =>
      ({ type: 'setPurchase', entryId: clay.id, bundle, quantity }) as const;

    expect(after(having(), buy(20, 20), buy(10, 10), buy(20, 40))).toEqual([clay, iron]);
    expect(after(having(clay, iron), buy(20, 0))).toEqual([iron]);
  });

  it('puts what was given back where it was', () => {
    expect(after(having(iron), { type: 'setPurchase', entryId: clay.id, bundle: 20, quantity: 40, at: 0 })).toEqual([
      clay,
      iron,
    ]);
  });

  it('adds what comes back to what was bought since', () => {
    const back = { type: 'addPurchase', entryId: rope, quantity: 2, at: 0 } as const;

    expect(after(having(iron, { ...two, quantity: 5 }), back)).toEqual([iron, { ...two, quantity: 7 }]);
    expect(after(having(iron), back)).toEqual([two, iron]);
  });

  it('restores earlier purchases and leaves the other entries alone', () => {
    expect(after(having(free, iron), { type: 'restorePurchases', purchases: [two, clay] })).toEqual([free, two, clay]);
  });

  it('keeps a free entry and a bought one of the same id apart', () => {
    expect(after(having(two), { type: 'toggleEntry', entryId: rope })).toEqual([two, free]);
    expect(after(having(two, free), { type: 'toggleEntry', entryId: rope })).toEqual([two]);
    expect(after(having(two, free), { type: 'toggleEquipped', entryId: rope })).toEqual([
      two,
      { id: rope, as: 'equipped' },
    ]);
    expect(after(having(two, free), { type: 'setPurchase', entryId: rope, quantity: 0 })).toEqual([free]);
  });

  it('never loses a purchase when an entry is replaced', () => {
    const selected = { type: 'selectEntry', entryId: 'demo:class:b', replaces: ['demo:class:a', rope] } as const;

    expect(after(having({ id: 'demo:class:a' }, two, free), selected)).toEqual([two, { id: 'demo:class:b' }]);
    expect(after(having(two), { type: 'selectEntry', entryId: rope, replaces: [] })).toEqual([two, free]);
  });

  it('keeps the choices of a bought thing when the free one goes', () => {
    const chosen = having(two, free);
    const choices = { [`${rope}#knot`]: { options: ['a'] } };
    const state = { ...chosen, character: { ...chosen.character, choices } };
    const untick = { type: 'toggleEntry', entryId: rope } as const;

    expect(
      reduceWithEntries(
        state,
        untick,
        packFind(() => null, {}),
      ).character.choices,
    ).toEqual(choices);
  });

  it('drops the choices of a bought thing with the last of it', () => {
    const chosen = having(two, free);
    const state = {
      ...chosen,
      character: { ...chosen.character, choices: { [`${rope}#knot`]: { options: ['a'] } } },
    };
    const sell = { type: 'setPurchase', entryId: rope, quantity: 0 } as const;

    expect(
      reduceWithEntries(
        state,
        sell,
        packFind(() => null, {}),
      ).character.choices,
    ).toEqual(state.character.choices);
    const gone = { ...state, character: { ...state.character, entries: [two] } };
    expect(
      reduceWithEntries(
        gone,
        sell,
        packFind(() => null, {}),
      ).character.choices,
    ).toEqual({});
  });
});

describe('reduceWithEntries of the shared cases', () => {
  it.each(draftCases)('$name', (draftCase) => {
    const entries = draftCase.entries as unknown as Entry[];
    const find = packFind(
      (id) => entries.find((entry) => entry.id === id) ?? null,
      draftCase as unknown as Pick<PluginPack, 'workflows'>,
    );
    const reduced = (draftCase.actions as unknown as WorkflowDraftAction[]).reduce(
      (state, action) => reduceWithEntries(state, action, find),
      {
        stepId: 'class',
        name: '',
        character: draftCase.character as unknown as CharacterDraft,
        startValues: draftCase.startValues as unknown as Record<string, number>,
      } as WorkflowDraftState,
    );

    expect(reduced.character).toEqual(draftCase.expected.character);
    expect(Object.keys(reduced.fallen ?? {}).sort()).toEqual(draftCase.expected.fallen);
  });
});

describe('lockedChanges', () => {
  const kept = {
    'create#swap': { options: ['a'] },
    'create#follow-up': { options: ['x'] },
    'create#gone': { options: ['y'] },
    'create#spent': { spend: { edge: 1 } },
  };
  const character = {
    ...start.character,
    choices: {
      'create#swap': { options: ['b'] },
      'create#follow-up': { options: ['z'] },
      'create#spent': { spend: { edge: 1 } },
    },
  };

  it('names the changed and the removed earlier choices that nothing offers', () => {
    const locked = lockedChanges(character, kept, new Set(['create#swap']), new Set(['create#follow-up']));

    expect(locked).toEqual({ 'create#follow-up': { options: ['x'] } });
    expect(lockedChanges(character, kept, new Set(['create#swap']), new Set(['create#gone']))).toEqual({
      'create#follow-up': { options: ['x'] },
      'create#gone': { options: ['y'] },
    });
  });

  it('is empty once they are restored, with the values they wrote', () => {
    const changed: WorkflowDraftState = {
      ...start,
      character: { ...character, values: { edge: 4 }, choices: { 'create#spent': { spend: { edge: 3 } } } },
    };
    const open = new Set(['create#spent']);
    const restored = workflowDraftReducer(changed, {
      type: 'restoreChoices',
      choices: lockedChanges(changed.character, { 'create#spent': { spend: { edge: 1 } } }, new Set(), open),
    });

    expect(restored.character.choices).toEqual({ 'create#spent': { spend: { edge: 1 } } });
    expect(restored.character.values).toEqual({ edge: 1 });
    expect(lockedChanges(restored.character, { 'create#spent': { spend: { edge: 1 } } }, new Set(), open)).toEqual({});
  });

  it('lets the answer of another pick move when one goes, and nothing else', () => {
    const [low, high, mid] = ['low', 'high', 'mid'].map((id) => ({ options: [id] }));
    const twice = { 'demo:feat:a#aim': low!, 'demo:feat:a#aim@2': high! };
    const open = new Set(Object.keys(twice));
    const gifts = (count: number) => ({
      'create#gift': { entries: Array.from({ length: count }, () => 'demo:feat:a') },
    });
    const lockedOf = (choices: CharacterDraft['choices'], picks: number, former: CharacterDraft['choices'] = twice) => {
      const kept = { ...gifts(Object.keys(former).length), ...former };
      const now = { ...start.character, choices: { ...gifts(picks), ...choices } };
      return lockedChanges(now, kept, new Set(['create#gift']), open);
    };

    expect(lockedOf({ 'demo:feat:a#aim': high! }, 1)).toEqual({ 'demo:feat:a#aim@2': low });
    expect(lockedOf({ 'demo:feat:a#aim': mid! }, 1)).toEqual(twice);
    expect(lockedOf({ 'demo:feat:a#aim': high!, 'demo:feat:a#aim@2': low! }, 1)).toEqual(twice);
    // The pick was taken again, so nothing went
    expect(lockedOf({ 'demo:feat:a#aim': high! }, 2)).toEqual(twice);
    // An invented pick explains nothing
    expect(lockedOf({ 'demo:feat:a#aim': mid!, 'demo:feat:a#aim@2': low!, 'demo:feat:a#aim@3': high! }, 2)).toEqual(
      twice,
    );
    const once = { 'demo:feat:a#aim': low! };
    expect(lockedOf({ 'demo:feat:a#aim': mid!, 'demo:feat:a#aim@2': low! }, 1, once)).toEqual(once);
    // Without an answer of the first pick the others move all the same
    const later = { 'create#gift': gifts(3)['create#gift'], 'demo:feat:a#aim@2': low!, 'demo:feat:a#aim@3': high! };
    const moved = { ...gifts(2), 'demo:feat:a#aim': low!, 'demo:feat:a#aim@2': high! };
    expect(lockedChanges({ ...start.character, choices: moved }, later, new Set(['create#gift']), new Set())).toEqual(
      {},
    );
  });
});

describe('picks of the same option', () => {
  const aim = {
    id: 'aim',
    type: 'pick' as const,
    count: 1,
    options: [{ id: 'low' }, { id: 'high' }, { id: 'far' }],
  };
  const spark: Entry = { id: 'demo:charm:spark', type: 'charm', name: { en: 'Spark' }, choices: [aim] };
  const find = packFind((id) => (id === spark.id ? spark : null), {});
  const gift = { id: 'gift', type: 'pick' as const, count: 3, from: { types: ['charm'] } };
  const sparks = (count: number) => ({ entries: Array.from({ length: count }, () => spark.id) });
  const answers = {
    [`${spark.id}#aim`]: { options: ['low'] },
    [`${spark.id}#aim@2`]: { options: ['high'] },
    [`${spark.id}#aim@3`]: { options: ['far'] },
  };
  const state = {
    ...start,
    character: { ...start.character, choices: { 'create#gift': sparks(3), ...answers } },
  };

  it.each([
    [0, 'low', ['high', 'far']],
    [1, 'high', ['low', 'far']],
    [2, 'far', ['low', 'high']],
  ])('go one by one, pick %i with its own answer %s', (index, gone, left) => {
    const { character, fallen } = reduceWithEntries(
      state,
      { type: 'choose', key: 'create#gift', selection: sparks(2), removed: { index, choice: gift } },
      find,
    );

    expect(character.choices).toEqual({
      'create#gift': sparks(2),
      [`${spark.id}#aim`]: { options: [left[0]] },
      [`${spark.id}#aim@2`]: { options: [left[1]] },
    });
    expect(Object.values(fallen ?? {})).toEqual([{ options: [gone] }]);
  });

  it('leave the answer of an entry that something else brings too', () => {
    const sing: Entry = {
      id: 'demo:skill:sing',
      type: 'skill',
      name: { en: 'Sing' },
      choices: [{ ...aim, id: 'tone' }],
    };
    const climb: Entry = { id: 'demo:skill:climb', type: 'skill', name: { en: 'Climb' } };
    const echo: Entry = {
      id: 'demo:charm:echo',
      type: 'charm',
      name: { en: 'Echo' },
      choices: [{ id: 'skill', type: 'pick', count: 1, from: { types: ['skill'] } }],
    };
    const known = [sing, climb, echo];
    const unpickFirst = (first: string, second: string, tones: CharacterDraft['choices']) =>
      reduceWithEntries(
        {
          ...start,
          character: {
            ...start.character,
            entries: [{ id: sing.id }],
            choices: {
              'create#gift': { entries: [echo.id, echo.id] },
              [`${echo.id}#skill`]: { entries: [first] },
              [`${echo.id}#skill@2`]: { entries: [second] },
              ...tones,
            },
          },
        },
        {
          type: 'choose',
          key: 'create#gift',
          selection: { entries: [echo.id] },
          removed: { index: 0, choice: gift },
        },
        packFind((id) => known.find((entry) => entry.id === id) ?? null, {}),
      ).character.choices;
    const left = (skill: string) => ({
      'create#gift': { entries: [echo.id] },
      [`${echo.id}#skill`]: { entries: [skill] },
      [`${sing.id}#tone`]: { options: ['low'] },
    });

    expect(unpickFirst(sing.id, climb.id, { [`${sing.id}#tone`]: { options: ['low'] } })).toEqual(left(climb.id));
    expect(
      unpickFirst(climb.id, sing.id, {
        [`${sing.id}#tone`]: { options: ['low'] },
        [`${sing.id}#tone@2`]: { options: ['high'] },
      }),
    ).toEqual(left(sing.id));
  });
});
