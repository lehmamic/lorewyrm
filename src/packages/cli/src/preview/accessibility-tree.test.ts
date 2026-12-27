import { describe, expect, it } from 'vitest';

import { type ProtocolNode, readTree, textOf, withRole } from './accessibility-tree.ts';

function node(nodeId: string, role: string, name = '', more: Partial<ProtocolNode> = {}): ProtocolNode {
  return { nodeId, ignored: false, role: { value: role }, name: { value: name }, ...more };
}

describe('readTree', () => {
  const tree = readTree([
    node('1', 'RootWebArea', 'Preview', { childIds: ['2', '9'] }),
    node('2', 'generic', '', { childIds: ['3'] }),
    node('3', 'group', 'Lantern  colour ', { childIds: ['4', '7', '8'] }),
    node('4', 'paragraph', '', { childIds: ['5', '6'] }),
    node('5', 'StaticText', 'From '),
    node('6', 'StaticText', 'Warden'),
    node('7', 'radio', 'Violet', {
      backendDOMNodeId: 12,
      description: { value: 'Rare.\nReserved.' },
      properties: [
        { name: 'checked', value: { value: 'false' } },
        { name: 'disabled', value: { value: true } },
      ],
    }),
    node('8', 'spinbutton', 'Lamp', {
      value: { value: 2 },
      properties: [
        { name: 'valuemin', value: { value: 0 } },
        { name: 'valuemax', value: { value: 3 } },
      ],
    }),
    node('9', 'button', 'Hidden', { ignored: true }),
  ]);

  it('leaves out what a reader does not hear and keeps the structure', () => {
    expect(tree.children.map(({ role, name }) => [role, name])).toEqual([['group', 'Lantern colour']]);
    expect(withRole(tree, 'button')).toEqual([]);
  });

  it('reads the state of an element', () => {
    expect(withRole(tree, 'radio')[0]).toMatchObject({
      name: 'Violet',
      description: 'Rare. Reserved.',
      isChecked: false,
      isDisabled: true,
      id: 12,
    });
    expect(withRole(tree, 'spinbutton')[0]).toMatchObject({ value: '2', min: 0, max: 3 });
  });

  it('reads the text of a node as one line', () => {
    expect(textOf(withRole(tree, 'paragraph')[0]!)).toBe('From Warden');
  });
});
