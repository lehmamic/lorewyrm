import { describe, expect, it } from 'vitest';

import type { AxNode } from './accessibility-tree.ts';
import { choiceOf, optionsOf } from './flow-elements.ts';

let ids = 0;

function node(role: string, name: string, ...children: AxNode[]): AxNode {
  const state = { description: '', value: '', isChecked: false, isDisabled: false };
  return { role, name, ...state, id: (ids += 1), children };
}

const field = (hint: string) => node('group', 'Songs', node('paragraph', '', node('StaticText', hint)));

describe('a choice named with from', () => {
  const texts = ['Choose 3:', '2 from', 'Warden', ',', '1 from', 'Calling', ': Seer'];
  const joined = node('group', 'Songs', node('paragraph', '', ...texts.map((text) => node('StaticText', text))));
  const german = field('Wähle 2: 1 von Wache, 1 von Gabe');
  const other = field('From Tinker');
  const page = node('main', '', joined, german, other);
  const find = (from: string) => choiceOf(page, { choice: 'Songs', from });

  it.each([
    ['Warden', joined],
    ['Calling', joined],
    ['Calling: Seer', joined],
    ['Gabe', german],
    ['Tinker', other],
  ])('finds the field of %s', (from, found) => {
    expect(find(from)).toBe(found);
  });

  it('names every source when the name is not enough', () => {
    expect(() => choiceOf(page, { choice: 'Songs' })).toThrow('"Warden", "Calling: Seer", "Wache", "Gabe", "Tinker"');
  });
});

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
