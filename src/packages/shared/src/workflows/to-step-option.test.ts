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
  toStepOption(found, description, undefined, localize, (text) => text);

describe('toStepOption', () => {
  it('shows the subtitle of the plugin as facts beside the short text of the entry', () => {
    expect(offer({ subtitle: '1st level' })).toMatchObject({
      facts: '1st level',
      description: [{ kind: 'text', text: 'Short.' }],
      more: { entryId: 'demo:spell:a' },
    });
    expect(offer({}).facts).toBeUndefined();
    expect(offer(null).description).toEqual([{ kind: 'text', text: 'Short.' }]);
  });
});
