import { describe, expect, it } from 'vitest';

import type { AxNode } from './accessibility-tree.ts';
import { optionsOf } from './flow-elements.ts';

function node(role: string, name: string, ...children: AxNode[]): AxNode {
  return { role, name, description: '', value: '', isChecked: false, isDisabled: false, children };
}

describe('optionsOf', () => {
  it('leaves the options of a choice inside a card to that choice', () => {
    const inner = node('group', 'Instrument', node('radiogroup', 'Instrument', node('radio', 'Drum')));
    const outer = node(
      'group',
      'Kit',
      node('radiogroup', 'Kit', node('radio', 'Bundle'), inner, node('radio', 'Coins')),
    );

    expect(optionsOf(outer).map(({ name }) => name)).toEqual(['Bundle', 'Coins']);
    expect(optionsOf(inner).map(({ name }) => name)).toEqual(['Drum']);
  });
});
