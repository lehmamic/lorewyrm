import { describe, expect, it } from 'vitest';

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
const offer = (subtitle?: string) =>
  toStepOption(found, subtitle ? { subtitle } : undefined, undefined, localize, (text) => text).description;

describe('toStepOption', () => {
  it('shows the subtitle of the plugin, else the short text of the entry', () => {
    expect(offer('1st level')).toEqual([{ kind: 'text', text: '1st level' }]);
    expect(offer()).toEqual([{ kind: 'text', text: 'Short.' }]);
  });
});
