import { allOf, type AxNode, textOf, withRole } from './accessibility-tree.ts';
import { FlowFailure } from './flow-failure.ts';
import type { Named } from './flow-script.ts';
import { printable } from './printable.ts';

const listed = 12;
// Why: the only words of the app that are read here, the language of a flow is one of the two.
const rowLists = ['Features and choices', 'Merkmale und Wahlen'];
const wholeRule = ['Read the whole rule', 'Ganze Regel lesen'];
const from = ['From', 'Von'];
const sumOfSources = /^(?:Choose|Wähle) \d+: (.*)$/;
const nextSource = /, (?=\d+ (?:from|von) )/;
const amount = /^\d+ (?:from|von) /;
const reopen = /^(Change selection|Auswahl ändern)$/;
const closedSection = /^(Not available|Nicht verfügbar) \(\d+\)$/;
// A collapsed list is opened first, its closed section shows only then.
export const hidingButtons = [reopen, closedSection];

export const quoted = (name: string) => `"${printable(name, 80)}"`;

export function someOf(names: readonly string[]): string {
  const unique = [...new Set(names)];
  const more = unique.length > listed ? ` and ${unique.length - listed} more` : '';
  return unique.length > 0 ? `${unique.slice(0, listed).map(quoted).join(', ')}${more}` : 'none';
}

export function mainOf(tree: AxNode): AxNode {
  return withRole(tree, 'main')[0] ?? tree;
}

export function originsOf(group: AxNode): string[] {
  for (const child of group.children.filter(({ role }) => role === 'paragraph')) {
    // The names are links, so the parts of the sentence are nodes of their own.
    const text = textOf(child).replaceAll(/ (?=[:,])/g, '');
    const word = from.find((candidate) => text.startsWith(`${candidate} `));
    if (word) {
      return [text.slice(word.length + 1)];
    }
    const sources = sumOfSources.exec(text)?.[1];
    if (sources) {
      return sources.split(nextSource).map((source) => source.replace(amount, ''));
    }
  }
  return [];
}

export const originOf = (group: AxNode): string | undefined => originsOf(group)[0];

const rowsOf = (tree: AxNode) => withRole(mainOf(tree), 'group').filter(({ name }) => rowLists.includes(name));

// The next row of a step that is closed, its choices are not in the page.
export function closedRow(tree: AxNode): AxNode | undefined {
  return rowsOf(tree)
    .flatMap((rows) => withRole(rows, 'heading'))
    .flatMap((heading) => withRole(heading, 'button'))
    .find(({ name, isExpanded }) => isExpanded === false && !closedSection.test(name));
}

export function shortenedRule(tree: AxNode): AxNode | undefined {
  return rowsOf(tree)
    .concat(withRole(mainOf(tree), 'region'))
    .flatMap((part) => withRole(part, 'button'))
    .find(({ name, isExpanded }) => isExpanded === false && wholeRule.includes(name));
}

const buttonOf = (node: AxNode, names: readonly string[]) =>
  withRole(node, 'button').find(({ name }) => names.includes(name));

// The card that stands for the picker once the entry of a step is selected, with the button that reopens it.
export function entryCard(tree: AxNode): { entry: string; change: AxNode } | null {
  for (const region of withRole(mainOf(tree), 'region')) {
    const change = buttonOf(region, [`Change ${region.name}`, `${region.name} ändern`]);
    if (change) {
      return { entry: region.name, change };
    }
  }
  return null;
}

export function keepButton(tree: AxNode, entry: string): AxNode | undefined {
  return buttonOf(mainOf(tree), [`Keep ${entry}`, `${entry} behalten`]);
}

// The part of the page that holds a choice: its fieldset, else the radio group or region of that name.
export function choiceOf(tree: AxNode, { choice, from: origin }: Named): AxNode | null {
  const main = mainOf(tree);
  const groups = withRole(main, 'group').filter(({ name }) => name === choice);
  const named =
    groups.length > 0
      ? groups
      : withRole(main, 'radiogroup', 'region').filter(
          (node, _, found) =>
            node.name === choice && !found.some((other) => other !== node && allOf(other).includes(node)),
        );
  // A source may carry the option that opened it, such as "Calling: Scholar".
  const isFrom = (source: string) => source === origin || source.startsWith(`${origin}: `);
  const fitting = origin === undefined ? named : named.filter((node) => originsOf(node).some(isFrom));
  if (fitting.length > 1) {
    const origins = fitting.flatMap(originsOf);
    throw new FlowFailure(
      `There are ${fitting.length} choices ${quoted(choice)}, name one with from: ${someOf(origins)}.`,
    );
  }
  return fitting[0] ?? null;
}

export function choiceNames(tree: AxNode): string[] {
  return withRole(mainOf(tree), 'group', 'radiogroup')
    .map(({ name }) => name)
    .filter((name) => name && !rowLists.includes(name));
}

export function optionsOf(container: AxNode): AxNode[] {
  // Why: a choice inside the card of an option is a choice of its own, its options are not those of the outer one.
  const inner = new Set(
    withRole(container, 'radiogroup')
      .flatMap((cards) => withRole(cards, 'group'))
      .flatMap((group) => withRole(group, 'radio', 'checkbox')),
  );
  const options = withRole(container, 'radio', 'checkbox').filter((node) => !inner.has(node));
  // Why: the switch "<item>: equipped" belongs to an item, it is no option.
  return options.filter(
    ({ name, role }) =>
      role === 'radio' || !options.some((other) => name.startsWith(`${other.name}: `) && other.name !== name),
  );
}

export type BonusButton = { node: AxNode; value: string; amount: number };

// The buttons of a bonus on the tiles of the scores, named such as "+2 Strength from Sage".
export function bonusButtons(tree: AxNode, origin: string): BonusButton[] {
  const endings = from.map((word) => ` ${word.toLowerCase()} ${origin}`);
  return withRole(mainOf(tree), 'button').flatMap((node) => {
    const ending = endings.find((candidate) => node.name.endsWith(candidate));
    const [, amount, value] = /^([+−]\d+) (.+)$/.exec(ending ? node.name.slice(0, -ending.length) : '') ?? [];
    return amount && value ? [{ node, value, amount: toNumber(amount) }] : [];
  });
}

// A nested group is a choice of its own, such as a bonus on the tiles.
function ownNodes(container: AxNode): AxNode[] {
  return container.children.flatMap((node) => (node.role === 'group' ? [] : [node, ...ownNodes(node)]));
}

// The radio group of the numbers to hand out, such as "2 / 1".
export function distributionsOf(container: AxNode): { radio: AxNode; numbers: number[] }[] {
  const pattern = /^[+−-]?\d+( \/ [+−-]?\d+)*$/;
  const group = ownNodes(container).find((node) => {
    const radios = node.role === 'radiogroup' ? withRole(node, 'radio') : [];
    return radios.length > 0 && radios.every(({ name }) => pattern.test(name));
  });
  return (group ? withRole(group, 'radio') : []).map((radio) => ({
    radio,
    numbers: radio.name.split(' / ').map(toNumber),
  }));
}

export function toNumber(text: string): number {
  return Number(text.replace('−', '-'));
}

export function holds(pool: readonly number[], wanted: readonly number[]): boolean {
  const left = [...pool];
  return wanted.every((value) => {
    const at = left.indexOf(value);
    if (at >= 0) {
      left.splice(at, 1);
    }
    return at >= 0;
  });
}

// The texts of the open points that keep a workflow from being finished.
export function openPointsOf(tree: AxNode): string[] {
  const main = mainOf(tree);
  const points = withRole(main, 'status')
    .flatMap((status) => withRole(status, 'listitem'))
    .map(textOf);
  const invalid = withRole(main, 'alert').map(textOf);
  return [...points, ...invalid].filter(Boolean);
}
