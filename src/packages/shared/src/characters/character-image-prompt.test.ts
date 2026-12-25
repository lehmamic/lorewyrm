import { describe, expect, it } from 'vitest';

import type { CharacterDraft, Entry, PluginPack } from '@lorewyrm/plugin-api';

import { characterImagePrompt, type PromptSubject, publicNpcTexts } from './character-image-prompt';

const label = (en: string) => ({ en });

const entries = [
  { id: 'emberfall:kin:moss', type: 'kin', name: label('Mossfolk') },
  { id: 'emberfall:calling:ferry', type: 'calling', name: label('Ferry guide') },
] as Entry[];

const textStep = {
  id: 'tale',
  kind: 'text',
  label: label('Tale'),
  fields: [
    { id: 'look', label: label('Looks') },
    { id: 'mood', label: label('Mood'), options: [{ id: 'grim', label: label('Grim') }] },
  ],
};

const pack = {
  entries,
  workflows: [
    {
      id: 'create',
      kind: 'create',
      label: label('Create'),
      steps: [
        { id: 'kin', kind: 'select-entry', label: label('Kin'), entries: { types: ['kin'] } },
        { id: 'calling', kind: 'select-entry', label: label('Calling'), entries: { types: ['calling'] } },
        textStep,
      ],
    },
  ],
} as unknown as PluginPack;

const character = {
  systemId: 'emberfall',
  level: 3,
  values: { grit: 4 },
  choices: {},
  entries: entries.map(({ id }) => ({ id })),
  data: { details: { look: 'Tall.\nOne boot.', mood: 'grim', hidden: 'not a field of the workflow' } },
  play: { notes: 'Owes the guild money.' },
} as unknown as CharacterDraft;

const labels = {
  intro: 'A portrait.',
  name: 'Name',
  level: 'Level',
  appearance: 'Appearance',
  background: 'Background',
};

const prompt = (subject: PromptSubject, state: CharacterDraft | null = character, rules: PluginPack | null = pack) =>
  characterImagePrompt({
    subject,
    character: state,
    pack: rules,
    find: (id) => entries.find((entry) => entry.id === id) ?? null,
    localize: (text) => text.en,
    labels,
  });

const player: PromptSubject = { kind: 'player', name: 'Aria' };

describe('characterImagePrompt', () => {
  it('lists name, chosen entries, level and texts, and nothing of play', () => {
    expect(prompt(player)).toBe(
      'A portrait.\nName: Aria\nKin: Mossfolk\nCalling: Ferry guide\nLevel: 3\nLooks: Tall.\nOne boot.\nMood: Grim',
    );
  });

  it('leaves out what a draft does not have yet', () => {
    const draft = { systemId: 'emberfall', values: {}, choices: {}, entries: [] };

    expect(prompt({ kind: 'player', name: null }, draft)).toBe('A portrait.');
  });

  it('keeps name and level without a plugin', () => {
    expect(prompt(player, character, null)).toBe('A portrait.\nName: Aria\nLevel: 3');
  });

  it('works for a rule system without steps that select entries', () => {
    const textOnly = { entries: [], workflows: [{ id: 'create', kind: 'create', steps: [textStep] }] };

    expect(prompt(player, character, textOnly as unknown as PluginPack)).toBe(
      'A portrait.\nName: Aria\nLevel: 3\nLooks: Tall.\nOne boot.\nMood: Grim',
    );
  });

  it('takes nothing the game master wrote from an NPC whose article is not published', () => {
    const article = { name: 'Vex', status: 'DRAFT', npc: { appearance: 'A grey cloak.', background: 'A spy.' } };

    expect(prompt({ kind: 'npc', texts: publicNpcTexts(article) })).toBe(
      'A portrait.\nKin: Mossfolk\nCalling: Ferry guide\nLevel: 3',
    );
  });

  it('takes name, appearance and background of a published NPC article', () => {
    const article = { name: 'Vex', status: 'PUBLISHED', npc: { appearance: 'A grey cloak.', background: null } };

    expect(prompt({ kind: 'npc', texts: publicNpcTexts(article) })).toBe(
      'A portrait.\nName: Vex\nKin: Mossfolk\nCalling: Ferry guide\nLevel: 3\nAppearance: A grey cloak.',
    );
  });
});
