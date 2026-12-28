// A node of Chrome's Accessibility.getFullAXTree, as far as the flow reads it.
export type ProtocolNode = {
  nodeId: string;
  ignored: boolean;
  role?: { value?: unknown };
  name?: { value?: unknown };
  description?: { value?: unknown };
  value?: { value?: unknown };
  properties?: { name: string; value: { value?: unknown } }[];
  childIds?: string[];
  backendDOMNodeId?: number;
};

export type AxNode = {
  role: string;
  // Whitespace is collapsed in name, description and value.
  name: string;
  description: string;
  value: string;
  isChecked: boolean;
  isDisabled: boolean;
  isExpanded?: boolean;
  isPressed?: boolean;
  min?: number;
  max?: number;
  id?: number;
  children: AxNode[];
};

const meaningless = new Set(['generic', 'none', 'InlineTextBox', 'LabelText', 'Legend']);

export function collapsed(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

const textOfValue = (value: unknown): string =>
  typeof value === 'string' || typeof value === 'number' ? collapsed(String(value)) : '';

const emptyNode: AxNode = {
  role: 'RootWebArea',
  name: '',
  description: '',
  value: '',
  isChecked: false,
  isDisabled: false,
  children: [],
};

// Ignored and meaningless nodes are left out, their children take their place.
export function readTree(nodes: readonly ProtocolNode[]): AxNode {
  const byId = new Map(nodes.map((node) => [node.nodeId, node]));
  const read = (node: ProtocolNode): AxNode[] => {
    const children = (node.childIds ?? []).flatMap((id) => {
      const child = byId.get(id);
      return child ? read(child) : [];
    });
    const role = textOfValue(node.role?.value);
    if (node.ignored || meaningless.has(role)) {
      return children;
    }
    const property = (name: string) => node.properties?.find((candidate) => candidate.name === name)?.value.value;
    const min = property('valuemin');
    const max = property('valuemax');
    return [
      {
        role,
        name: textOfValue(node.name?.value),
        description: textOfValue(node.description?.value),
        value: textOfValue(node.value?.value),
        isChecked: property('checked') === 'true' || property('checked') === true,
        isDisabled: property('disabled') === true,
        ...(typeof property('expanded') === 'boolean' && { isExpanded: property('expanded') === true }),
        // A toggle button states it as a tristate.
        ...(String(property('pressed')) === 'true' && { isPressed: true }),
        ...(typeof min === 'number' && { min }),
        ...(typeof max === 'number' && { max }),
        ...(node.backendDOMNodeId !== undefined && { id: node.backendDOMNodeId }),
        children,
      },
    ];
  };
  const [root] = nodes;
  const [tree, ...more] = root ? read(root) : [];
  return tree && more.length === 0 ? tree : { ...emptyNode, children: tree ? [tree, ...more] : [] };
}

// The node and everything below it, in the order of the page.
export function allOf(node: AxNode): AxNode[] {
  return [node, ...node.children.flatMap(allOf)];
}

export function withRole(node: AxNode, ...roles: string[]): AxNode[] {
  return allOf(node).filter(({ role }) => roles.includes(role));
}

// The text a reader hears when the node is read out.
export function textOf(node: AxNode): string {
  if (node.role === 'StaticText') {
    return node.name;
  }
  const parts = node.children.map(textOf);
  return collapsed((parts.length > 0 ? parts : [node.name, node.value]).join(' '));
}
