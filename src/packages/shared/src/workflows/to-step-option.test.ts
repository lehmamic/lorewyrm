import { describe, expect, it } from 'vitest';

import type { OptionDescription } from '@lorewyrm/plugin-api';

import type { RuleEntry } from '../rule-engine/rule-entries/rule-entry';
import { toStepOption } from './to-step-option';

const found: RuleEntry = {
  entry: {
    id: 'demo:spell:a',
    type: 'spell',
    name: { en: 'A' },
    summary: { en: 'Short.' },
    description: { en: 'At length.' },
  },
  isOpen: true,
  isInCompendium: true,
};
const localize = (text: { en?: string }) => text.en ?? '';
const offer = (description: OptionDescription | null) =>
  toStepOption(found, description, undefined, localize, (text) => text).description;

describe('toStepOption', () => {
  it('shows the subtitle of the plugin, else the short text of the entry', () => {
    expect(offer({ subtitle: '1st level' })).toEqual([{ kind: 'text', text: '1st level', isTermList: true }]);
    expect(offer({})).toEqual([{ kind: 'text', text: 'Short.' }]);
  });

  it('shows no text until the plugin has answered', () => {
    expect(offer(null)).toBeUndefined();
  });
});
