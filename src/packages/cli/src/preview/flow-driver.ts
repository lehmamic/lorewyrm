import { setTimeout as sleep } from 'node:timers/promises';

import type { Workflow } from '@lorewyrm/plugin-api';

import { allOf, type AxNode, collapsed, textOf, withRole } from './accessibility-tree.ts';
import {
  type BonusButton,
  bonusButtons,
  choiceNames,
  choiceOf,
  closedRow,
  distributionsOf,
  entryCard,
  hidingButtons,
  holds,
  keepButton,
  mainOf,
  openPointsOf,
  optionsOf,
  originOf,
  quoted,
  shortenedRule,
  someOf,
  toNumber,
} from './flow-elements.ts';
import { FlowFailure } from './flow-failure.ts';
import type { FlowCommand, Named } from './flow-script.ts';
import type { PictureLocale, PreviewPage, ReadyReport } from './preview-page.ts';

// How often in a row the report has to be ready after an input.
const settledLooks = 4;
const pollMs = 100;

export type DriverPage = Pick<PreviewPage, 'load' | 'ready' | 'tree' | 'click' | 'press' | 'insert' | 'queueDice'>;

export type Flow = {
  page: DriverPage;
  workflows: readonly Workflow[];
  // The character the sheet commands start with.
  character: string;
  newCharacter: string;
  locale: PictureLocale;
  // How long an element is waited for.
  findTimeoutMs?: number;
  // What confirm allowed, for the next command of that choice.
  agreed: { choice: string; option: string }[];
  report: ReadyReport | null;
};

export async function settle(flow: Flow): Promise<ReadyReport> {
  flow.report = await flow.page.ready(settledLooks);
  return flow.report;
}

// Looks until it finds something, the page may still be showing it.
async function find<T>(
  flow: Flow,
  look: (tree: AxNode) => T | null | undefined | Promise<T | null | undefined>,
  missing: (tree: AxNode) => string,
) {
  const deadline = performance.now() + (flow.findTimeoutMs ?? 3000);
  for (;;) {
    const tree = await flow.page.tree();
    const found = await look(tree);
    if (found !== null && found !== undefined) {
      return found;
    }
    if (performance.now() >= deadline) {
      throw new FlowFailure(missing(tree));
    }
    await sleep(pollMs);
  }
}

async function click(flow: Flow, node: AxNode): Promise<ReadyReport> {
  await flow.page.click(node);
  return settle(flow);
}

async function clickButton(flow: Flow, name: string): Promise<ReadyReport> {
  const button = await find(
    flow,
    (tree) => withRole(mainOf(tree), 'button').findLast((node) => node.name === name && !node.isDisabled),
    (tree) =>
      `There is no button ${quoted(name)} to press, there are: ${someOf(withRole(mainOf(tree), 'button').map((node) => node.name))}.`,
  );
  return click(flow, button);
}

// Opens the rows of a step, their choices are in the page only then. Also their shortened rules, to read them.
async function openRows(flow: Flow, withRules = false): Promise<void> {
  const next = (tree: AxNode) => closedRow(tree) ?? (withRules ? shortenedRule(tree) : undefined);
  const pressed = new Set<number | undefined>();
  for (let button = next(await flow.page.tree()); button; button = next(await flow.page.tree())) {
    if (pressed.has(button.id)) {
      throw new FlowFailure(`${quoted(button.name)} does not open.`);
    }
    pressed.add(button.id);
    await click(flow, button);
  }
}

// Opens the rows only when the page does not show what is looked for.
async function openRowsUnless(flow: Flow, isShown: (tree: AxNode) => boolean): Promise<void> {
  if (!isShown(await flow.page.tree())) {
    await openRows(flow, true);
  }
}

function shownStep(flow: Flow): { id: string; label: string } | undefined {
  const workflow = flow.report?.workflow;
  return workflow?.steps.find(({ id }) => id === workflow.step);
}

const cardsOf = (tree: AxNode, step: string) => withRole(mainOf(tree), 'radiogroup').find((node) => node.name === step);

// Brings back the picker behind the card of a selected entry, and says which entry that was.
async function openPicker(flow: Flow, step: string): Promise<string | null> {
  const tree = await flow.page.tree();
  const card = cardsOf(tree, step) ? null : entryCard(tree);
  if (!card) {
    return null;
  }
  await click(flow, card.change);
  return card.entry;
}

async function closePicker(flow: Flow, entry: string): Promise<void> {
  const keep = keepButton(await flow.page.tree(), entry);
  if (keep) {
    await click(flow, keep);
  }
}

function choice(flow: Flow, named: Named): Promise<AxNode> {
  return find(
    flow,
    async () => {
      await openRows(flow);
      if (named.choice === collapsed(shownStep(flow)?.label ?? '')) {
        await openPicker(flow, named.choice);
      }
      return choiceOf(await flow.page.tree(), named);
    },
    (tree) => {
      const origin = named.from === undefined ? '' : ` from ${quoted(named.from)}`;
      return `There is no choice ${quoted(named.choice)}${origin}, there are: ${someOf(choiceNames(tree))}.`;
    },
  );
}

const dialogOf = (tree: AxNode) => withRole(tree, 'alertdialog')[0];

// Says yes to the question that an input has just raised, when a confirm line allowed it.
async function answer(flow: Flow, named: Named, option: string, isAgreed = false): Promise<boolean> {
  const dialog = dialogOf(await flow.page.tree());
  const at = flow.agreed.findIndex((agreed) => agreed.choice === named.choice && agreed.option === option);
  if (!dialog) {
    return false;
  }
  const button = (name: string) => withRole(dialog, 'button').find((node) => node.name === name)!;
  if (at < 0 && !isAgreed) {
    await click(flow, button(flow.report!.controls.cancel));
    throw new FlowFailure(
      `${quoted(option)} asks first: ${quoted(dialog.name)}. Write confirm ${quoted(named.choice)} ${quoted(option)} before this line.`,
    );
  }
  if (at >= 0) {
    flow.agreed.splice(at, 1);
  }
  await click(flow, button(flow.report!.controls.choose));
  return true;
}

function requireAsked(flow: Flow, named: Named, options: readonly string[]): void {
  const unused = flow.agreed.find((agreed) => agreed.choice === named.choice && options.includes(agreed.option));
  if (unused) {
    throw new FlowFailure(`${quoted(unused.option)} asks nothing, remove the confirm line.`);
  }
}

function findOption(container: AxNode, name: string, option: string): AxNode {
  const options = optionsOf(container);
  const found = options.filter((node) => node.name === option);
  if (found.length === 0) {
    throw new FlowFailure(
      `${quoted(name)} has no option ${quoted(option)}, there are: ${someOf(options.map((node) => node.name))}.`,
    );
  }
  return found[0]!;
}

// Opens what a picker hides until all wanted options are in the page.
async function reveal(flow: Flow, look: () => Promise<AxNode>, wanted: readonly string[]): Promise<AxNode> {
  let container = await look();
  for (const hiding of hidingButtons) {
    const shown = new Set(optionsOf(container).map(({ name }) => name));
    if (wanted.every((option) => shown.has(option))) {
      break;
    }
    // Why: the radio group of a step holds only the cards, the buttons of its list are beside it.
    const scope = container.role === 'radiogroup' ? mainOf(await flow.page.tree()) : container;
    const button = withRole(scope, 'button').find((node) => hiding.test(node.name) && !node.isExpanded);
    if (button) {
      await click(flow, button);
      container = await look();
    }
  }
  return container;
}

async function pick(flow: Flow, named: Named, option: string): Promise<void> {
  const node = findOption(await reveal(flow, () => choice(flow, named), [option]), named.choice, option);
  if (node.isChecked) {
    return;
  }
  if (node.isDisabled) {
    throw new FlowFailure(`${quoted(option)} cannot be picked: ${node.description || 'it is disabled'}`);
  }
  await click(flow, node);
  await answer(flow, named, option);
  if (!findOption(await choice(flow, named), named.choice, option).isChecked) {
    throw new FlowFailure(`${quoted(option)} is not picked after the click.`);
  }
}

// A Select of the app: the field is pressed, then the entry of its list.
async function selectIn(flow: Flow, field: AxNode, pickFrom: (options: AxNode[]) => AxNode): Promise<void> {
  await click(flow, field);
  const options = await find(
    flow,
    (tree) => {
      const found = withRole(tree, 'option');
      return found.length > 0 ? found : null;
    },
    () => `The list of ${quoted(field.name)} did not open.`,
  );
  let wanted: AxNode;
  try {
    wanted = pickFrom(options);
  } catch (error) {
    await flow.page.press('Escape');
    await settle(flow);
    throw error;
  }
  await click(flow, wanted);
}

async function choose(flow: Flow, { choice: name, from, options }: Extract<FlowCommand, { op: 'choose' }>) {
  const named = { choice: name, from };
  const [only, ...more] = options;
  if (only !== undefined && more.length === 0 && isEntryStep(flow, name)) {
    return selectEntry(flow, only);
  }
  const container = await reveal(flow, () => choice(flow, named), options);
  const all = optionsOf(container);
  const [list] = withRole(container, 'combobox');

  if (all.length === 0 && list && options.length === 1) {
    await selectIn(flow, list, (found) => {
      const [unset, ...numbers] = found.map((node) => toNumber(node.name));
      if (Number.isNaN(unset) && numbers.length > 0 && !numbers.some(Number.isNaN)) {
        throw new FlowFailure(`${quoted(name)} hands out numbers, use assign.`);
      }
      const wanted = found.find((node) => node.name === options[0]);
      if (!wanted) {
        throw new FlowFailure(
          `${quoted(name)} has no option ${quoted(options[0]!)}, there are: ${someOf(found.map((node) => node.name))}.`,
        );
      }
      return wanted;
    });
    await answer(flow, named, options[0]!);
    if (withRole(await choice(flow, named), 'combobox')[0]?.value !== options[0]) {
      throw new FlowFailure(`${quoted(options[0]!)} is not picked after the click.`);
    }
    requireAsked(flow, named, options);
    return;
  }
  if (all.length === 0 && options.length === 0) {
    throw new FlowFailure(`${quoted(name)} has no option to clear.`);
  }

  options.forEach((option) => findOption(container, name, option));
  const others = all.filter((node) => node.isChecked && !options.includes(node.name));
  for (const other of others.filter((node) => node.role === 'checkbox')) {
    await click(flow, findOption(await choice(flow, named), name, other.name));
  }
  const unclearable = others.find((node) => node.role === 'radio');
  if (options.length === 0 && unclearable) {
    throw new FlowFailure(
      `${quoted(unclearable.name)} stays picked, a single choice is cleared with its button: click.`,
    );
  }
  for (const option of options) {
    await pick(flow, named, option);
  }
  const extra = optionsOf(await choice(flow, named)).find(
    (node) => node.role === 'checkbox' && node.isChecked && !options.includes(node.name),
  );
  if (extra) {
    throw new FlowFailure(`${quoted(extra.name)} is still picked.`);
  }
  requireAsked(flow, named, options);
}

function isEntryStep(flow: Flow, label: string): boolean {
  const step = shownStep(flow);
  const workflow = flow.workflows.find(({ id }) => id === flow.report?.workflow?.id);
  const isSelect = workflow?.steps.some(({ id, kind }) => id === step?.id && kind === 'select-entry') ?? false;
  return isSelect && collapsed(step!.label) === label;
}

async function selectEntry(flow: Flow, entry: string) {
  await settle(flow);
  const label = shownStep(flow)?.label;
  if (label === undefined) {
    throw new FlowFailure('select works on a step of a workflow, none is open.');
  }
  const named = { choice: collapsed(label) };
  const missing = () => `The step ${quoted(label)} has no cards to select.`;
  const cards = () => find(flow, (tree) => cardsOf(tree, named.choice), missing);
  const card = await find(flow, (tree) => (cardsOf(tree, named.choice) ? 'picker' : entryCard(tree)), missing);
  if (card !== 'picker') {
    if (card.entry === entry) {
      return requireAsked(flow, named, [entry]);
    }
    await click(flow, card.change);
  }
  const node = findOption(await reveal(flow, cards, [entry]), named.choice, entry);
  if (node.isChecked) {
    await closePicker(flow, entry);
  } else {
    if (node.isDisabled) {
      throw new FlowFailure(`${quoted(entry)} cannot be picked: ${node.description || 'it is disabled'}`);
    }
    await click(flow, node);
    await answer(flow, named, entry);
    const tree = await flow.page.tree();
    const left = cardsOf(tree, named.choice);
    if (left ? !findOption(left, named.choice, entry).isChecked : entryCard(tree)?.entry !== entry) {
      throw new FlowFailure(`${quoted(entry)} is not picked after the click.`);
    }
  }
  requireAsked(flow, named, [entry]);
}

function fieldOf(container: AxNode, name: string, choiceName: string): AxNode {
  const fields = withRole(container, 'combobox', 'spinbutton');
  const found = fields.find((node) => node.name === name);
  if (!found) {
    throw new FlowFailure(
      `${quoted(choiceName)} has no value ${quoted(name)}, there are: ${someOf(fields.map((node) => node.name))}.`,
    );
  }
  return found;
}

async function typeInto(flow: Flow, field: AxNode, text: string): Promise<void> {
  await flow.page.click(field);
  await flow.page.insert(text);
  await flow.page.press('Tab');
  await settle(flow);
}

// Point buy: what goes down first frees the points for what goes up.
async function spend(flow: Flow, named: Named, values: readonly [string, number][]) {
  const container = await choice(flow, named);
  const fields = withRole(container, 'spinbutton');
  values.forEach(([name]) => fieldOf(container, name, named.choice));
  const wanted = fields.map((field) => {
    const given = values.find(([name]) => name === field.name)?.[1];
    return { name: field.name, value: given ?? field.min ?? toNumber(field.value) };
  });
  const delta = ({ name, value }: { name: string; value: number }) =>
    value - toNumber(fields.find((field) => field.name === name)!.value);

  for (const { name, value } of wanted.filter((one) => delta(one) !== 0).sort((a, b) => delta(a) - delta(b))) {
    await typeInto(flow, fieldOf(await choice(flow, named), name, named.choice), String(value));
    await answer(flow, named, name);
    const now = fieldOf(await choice(flow, named), name, named.choice).value;
    if (toNumber(now) !== value) {
      throw new FlowFailure(`${quoted(name)} stays at ${now}, the points or the range do not allow ${value}.`);
    }
  }
}

// Picks the distribution, such as "2 / 1", that holds the numbers.
async function distribute(flow: Flow, named: Named, values: readonly [string, number][]): Promise<AxNode> {
  const numbers = values.map(([, value]) => value);
  const container = await choice(flow, named);
  const distributions = distributionsOf(container);
  const current = distributions.find(({ radio }) => radio.isChecked);
  if (distributions.length === 0 || (current && holds(current.numbers, numbers))) {
    return container;
  }
  const fitting = distributions.find((one) => holds(one.numbers, numbers));
  if (!fitting) {
    throw new FlowFailure(
      `No distribution of ${quoted(named.choice)} fits ${numbers.join(', ')}, there are: ${someOf(distributions.map(({ radio }) => radio.name))}.`,
    );
  }
  await click(flow, fitting.radio);
  // Equal numbers go out at once, one question then asks for all their targets.
  const names = values.map(([name]) => name);
  const agreed = flow.agreed.filter((one) => one.choice === named.choice && names.includes(one.option));
  if (await answer(flow, named, agreed[0]?.option ?? names[0]!)) {
    flow.agreed = flow.agreed.filter((one) => !agreed.includes(one));
  }
  return choice(flow, named);
}

// A bonus on the tiles has no fields, its buttons stand on the tiles outside of its heading.
async function handOutBonus(flow: Flow, named: Named, values: readonly [string, number][]) {
  const container = await distribute(flow, named, values);
  const origin = originOf(container) ?? named.choice;
  const buttons = async () => bonusButtons(await flow.page.tree(), origin);
  const isWanted = ({ value, amount }: BonusButton) =>
    values.some(([name, wanted]) => name === value && wanted === amount);
  for (const { node } of (await buttons()).filter((button) => button.node.isPressed && !isWanted(button))) {
    const extra = (await buttons()).find((button) => button.node.name === node.name && button.node.isPressed);
    if (extra) {
      await click(flow, extra.node);
    }
  }
  for (const [name, amount] of values) {
    const find = async () => (await buttons()).find((button) => button.value === name && button.amount === amount);
    const button = await find();
    if (!button) {
      throw new FlowFailure(
        `${quoted(named.choice)} has no button for ${amount} on ${quoted(name)}, there are: ${someOf((await buttons()).map(({ node }) => node.name))}.`,
      );
    }
    if (button.node.isPressed) {
      continue;
    }
    if (button.node.isDisabled) {
      throw new FlowFailure(`${quoted(name)} cannot take ${amount}: ${button.node.description || 'it is disabled'}`);
    }
    await click(flow, button.node);
    await answer(flow, named, name);
    if (!(await find())?.node.isPressed) {
      throw new FlowFailure(`${quoted(name)} did not take ${amount}.`);
    }
  }
}

// "Not assigned" is the first entry of the list of a value.
async function handOut(flow: Flow, named: Named, values: readonly [string, number][]) {
  let container = await choice(flow, named);
  values.forEach(([name]) => fieldOf(container, name, named.choice));
  container = await distribute(flow, named, values);

  const fields = withRole(container, 'combobox');
  // Why: a value that the target had before the command was agreed to, clearing it must not ask again.
  const before = new Set(fields.filter((field) => !Number.isNaN(toNumber(field.value))).map(({ name }) => name));
  const isKept = (field: AxNode) =>
    values.some(([name, value]) => name === field.name && toNumber(field.value) === value);
  for (const field of fields.filter((field) => !Number.isNaN(toNumber(field.value)) && !isKept(field))) {
    await selectIn(flow, fieldOf(await choice(flow, named), field.name, named.choice), ([none]) => none!);
  }
  for (const [name, value] of values) {
    const field = fieldOf(await choice(flow, named), name, named.choice);
    if (toNumber(field.value) === value) {
      continue;
    }
    await selectIn(flow, field, (options) => {
      const wanted = options.find((node) => toNumber(node.name) === value);
      if (!wanted) {
        const offered = options.slice(1).map((node) => node.name);
        throw new FlowFailure(
          `${quoted(name)} cannot take ${value}${field.description ? `: ${field.description}` : ''}, it offers: ${someOf(offered)}.`,
        );
      }
      return wanted;
    });
    await answer(flow, named, name, before.has(name));
    if (toNumber(fieldOf(await choice(flow, named), name, named.choice).value) !== value) {
      throw new FlowFailure(`${quoted(name)} did not take ${value}.`);
    }
  }
}

async function assign(flow: Flow, { choice: name, from, values }: Extract<FlowCommand, { op: 'assign' }>) {
  const named = { choice: name, from };
  const container = await choice(flow, named);
  const isBudget = withRole(container, 'spinbutton').length > 0;
  const hasFields = isBudget || withRole(container, 'combobox').length > 0;
  await (isBudget ? spend : hasFields ? handOut : handOutBonus)(flow, named, values);
  requireAsked(
    flow,
    named,
    values.map(([value]) => value),
  );
}

async function dice(flow: Flow, { choice: name, from, totals }: Extract<FlowCommand, { op: 'dice' }>) {
  const named = { choice: name, from };
  const container = await choice(flow, named);
  const button = withRole(container, 'button').find((node) => /\d*[dW]\d+/.test(node.name));
  if (!button) {
    throw new FlowFailure(`${quoted(name)} has no dice to roll.`);
  }
  await flow.page.queueDice(totals);
  await click(flow, button);
  const status = withRole(await choice(flow, named), 'status')
    .map(textOf)
    .join(' ');
  const rolled = /\d+(, \d+)*/.exec(status)?.[0];
  if (rolled !== totals.join(', ')) {
    throw new FlowFailure(
      `${quoted(name)} rolled ${rolled ?? 'nothing'}, not ${totals.join(', ')}: name one number for every roll of the choice.`,
    );
  }
}

function requireLockedBonus(option: string, buttons: readonly BonusButton[], why: string | undefined): void {
  if (!buttons.every(({ node }) => node.isDisabled)) {
    throw new FlowFailure(`${quoted(option)} is not locked.`);
  }
  if (why !== undefined && !buttons.some(({ node }) => node.description.includes(collapsed(why)))) {
    throw new FlowFailure(
      `${quoted(option)} is locked for another reason: ${buttons[0]!.node.description || 'none is shown'}`,
    );
  }
}

async function locked(flow: Flow, command: Extract<FlowCommand, { op: 'locked' }>) {
  const { choice: name, from, option, why } = command;
  const card = entryCard(await flow.page.tree());
  let container = await choice(flow, { choice: name, from });
  const field = withRole(container, 'combobox', 'spinbutton').find((node) => node.name === option);
  if (!field && withRole(container, 'combobox', 'spinbutton').length === 0) {
    const bonus = bonusButtons(await flow.page.tree(), originOf(container) ?? name).filter(
      ({ value }) => value === option,
    );
    if (bonus.length > 0) {
      requireLockedBonus(option, bonus, why);
      return;
    }
  }
  if (!field) {
    container = await reveal(flow, () => choice(flow, { choice: name, from }), [option]);
  }
  const node = field ?? findOption(container, name, option);
  // Why: a value offers no number either when all are handed out, only the reason tells a lock.
  if (field && why === undefined) {
    throw new FlowFailure(
      `${quoted(option)} is a value, name the reason of its lock: locked … ${quoted(option)} "<why>".`,
    );
  }
  let isLocked = node.isDisabled && !node.isChecked;
  if (node.role === 'spinbutton') {
    isLocked = node.max !== undefined && toNumber(node.value) >= node.max;
  }
  if (node.role === 'combobox') {
    await selectIn(flow, node, (options) => {
      // Why: a locked value offers only "not assigned".
      isLocked = options.length === 1;
      return options.find((candidate) => candidate.name === node.value) ?? options[0]!;
    });
  }
  if (!isLocked) {
    throw new FlowFailure(`${quoted(option)} is not locked.`);
  }
  if (why !== undefined && !node.description.includes(collapsed(why))) {
    throw new FlowFailure(`${quoted(option)} is locked for another reason: ${node.description || 'none is shown'}`);
  }
  // Why: the rows of the step are not in the page while its picker is open.
  if (card) {
    await closePicker(flow, card.entry);
  }
}

export async function requireNoDialog(flow: Flow): Promise<void> {
  const [dialog] = withRole(await flow.page.tree(), 'alertdialog', 'dialog');
  if (dialog) {
    throw new FlowFailure(`The script ends while the dialog ${quoted(dialog.name)} is open.`);
  }
}

async function see(flow: Flow, texts: readonly string[], isWanted: boolean) {
  const holding = (tree: AxNode) => {
    const shown = [mainOf(tree), ...withRole(tree, 'dialog', 'alertdialog')].map(textOf).join(' ');
    return texts.filter((text) => shown.includes(collapsed(text)) !== isWanted);
  };
  await openRowsUnless(flow, (tree) => isWanted && holding(tree).length === 0);
  await find(
    flow,
    (tree) => (holding(tree).length === 0 ? true : null),
    (tree) => `The page ${isWanted ? 'does not show' : 'shows'} ${holding(tree).map(quoted).join(', ')}.`,
  );
}

async function type(flow: Flow, field: string, text: string) {
  await openRowsUnless(flow, (tree) =>
    withRole(mainOf(tree), 'textbox', 'searchbox', 'spinbutton').some((node) => node.name === field),
  );
  const input = await find(
    flow,
    (tree) => withRole(mainOf(tree), 'textbox', 'searchbox', 'spinbutton').find((node) => node.name === field),
    (tree) =>
      `There is no field ${quoted(field)}, there are: ${someOf(withRole(mainOf(tree), 'textbox', 'searchbox', 'spinbutton').map((node) => node.name))}.`,
  );
  await typeInto(flow, input, text);
  const now = withRole(mainOf(await flow.page.tree()), input.role).find((node) => node.name === field)?.value;
  if (now !== collapsed(text)) {
    throw new FlowFailure(`${quoted(field)} holds ${quoted(now ?? '')}, not ${quoted(text)}.`);
  }
}

const clickable = ['button', 'link', 'tab', 'radio', 'checkbox', 'switch', 'menuitem', 'option', 'combobox'];

async function clickNamed(flow: Flow, name: string) {
  await openRowsUnless(flow, (tree) => allOf(tree).some((node) => clickable.includes(node.role) && node.name === name));
  const found = await find(
    flow,
    (tree) => {
      const nodes = allOf(tree).filter((node) => clickable.includes(node.role) && node.name === name);
      return nodes.length > 0 ? nodes : null;
    },
    (tree) => {
      const names = allOf(tree).filter((node) => clickable.includes(node.role) && node.name.includes(name));
      const similar = names.length > 0 ? ` There are: ${someOf(names.map((node) => node.name))}.` : '';
      return `There is nothing ${quoted(name)} to click.${similar}`;
    },
  );
  if (found.length > 1) {
    throw new FlowFailure(`There are ${found.length} elements ${quoted(name)}, click needs one.`);
  }
  if (found[0]!.isDisabled) {
    throw new FlowFailure(`${quoted(name)} is disabled.`);
  }
  await click(flow, found[0]!);
}

function workflowOf(flow: Flow, is: (workflow: Workflow) => boolean, missing: string): Workflow {
  const found = flow.workflows.find(is);
  if (!found) {
    throw new FlowFailure(`${missing} There are: ${someOf(flow.workflows.map(({ id }) => id))}.`);
  }
  return found;
}

const labelOf = ({ label }: Workflow, locale: PictureLocale) => collapsed(label[locale] ?? label.en);

// Presses the button of a workflow in the head of the sheet.
async function startFromSheet(flow: Flow, workflows: readonly Workflow[]) {
  const { workflow } = await settle(flow);
  if (workflow) {
    throw new FlowFailure(`The workflow ${workflow.id} is still open, a workflow starts from the sheet.`);
  }
  const names = workflows.map((candidate) => labelOf(candidate, flow.locale));
  const button = await find(
    flow,
    (tree) => withRole(mainOf(tree), 'button').find((node) => names.includes(node.name) && !node.isDisabled),
    () => `The sheet offers no button ${someOf(names)}, the workflow is not available to this character.`,
  );
  const report = await click(flow, button);
  if (!report.workflow) {
    throw new FlowFailure(`${quoted(button.name)} opened no workflow.`);
  }
}

async function requireOpen(flow: Flow) {
  const { workflow, controls } = await settle(flow);
  if (!workflow) {
    throw new FlowFailure('No workflow is open.');
  }
  return { ...workflow, controls };
}

async function next(flow: Flow) {
  const before = await requireOpen(flow);
  const report = await clickButton(flow, before.controls.next);
  if (report.workflow?.step === before.step) {
    throw new FlowFailure(`The workflow stays at the step ${before.step}.`);
  }
}

async function goTo(flow: Flow, step: string) {
  const open = await requireOpen(flow);
  const target = open.steps.findIndex(({ id }) => id === step);
  if (target < 0) {
    throw new FlowFailure(
      `The workflow has no step ${quoted(step)}, it shows: ${someOf(open.steps.map(({ id }) => id))}.`,
    );
  }
  if (open.step === step) {
    return;
  }
  const label = collapsed(open.steps[target]!.label);
  const stepper = withRole(mainOf(await flow.page.tree()), 'listitem').flatMap((item) => withRole(item, 'button'));
  const button = stepper.find(({ name }) => name === label || name.startsWith(`${label} `));
  if (!button) {
    throw new FlowFailure(`The step ${quoted(step)} has no button to open it.`);
  }
  await click(flow, button);
}

async function finish(flow: Flow) {
  const { controls, steps } = await requireOpen(flow);
  for (let presses = 0; presses < steps.length; presses += 1) {
    const buttons = withRole(mainOf(await flow.page.tree()), 'button');
    if (buttons.some(({ name }) => name === controls.finish)) {
      break;
    }
    await next(flow);
  }
  const report = await clickButton(flow, controls.finish);
  if (report.workflow) {
    const points = openPointsOf(await flow.page.tree());
    throw new FlowFailure(
      points.length > 0
        ? `The workflow is not finished, still open: ${points.join('; ')}`
        : 'The workflow is not finished.',
    );
  }
}

async function load(flow: Flow, query: { character: string; workflow?: string }) {
  await flow.page.load({ ...query, language: flow.locale, picture: '1' });
  await settle(flow);
}

// The page that the first command of a flow works on.
export async function open(flow: Flow, first: FlowCommand) {
  if (first.op !== 'create') {
    await load(flow, { character: flow.character });
  }
}

export type PlayedCommand = Exclude<FlowCommand, { op: 'shot' | 'locale' }>;

export async function play(flow: Flow, command: PlayedCommand): Promise<void> {
  switch (command.op) {
    case 'create': {
      const creation = workflowOf(flow, ({ kind }) => kind === 'create', 'There is no workflow of the kind create.');
      return load(flow, { character: flow.newCharacter, workflow: creation.id });
    }
    case 'level-up': {
      const advances = flow.workflows.filter(({ kind }) => kind === 'advance');
      workflowOf(flow, ({ kind }) => kind === 'advance', 'There is no workflow of the kind advance.');
      return startFromSheet(flow, advances);
    }
    case 'start': {
      const wanted = workflowOf(flow, ({ id }) => id === command.workflow, `There is no workflow ${command.workflow}.`);
      return startFromSheet(flow, [wanted]);
    }
    case 'goto':
      return goTo(flow, command.step);
    case 'next':
      return next(flow);
    case 'back': {
      const { controls } = await requireOpen(flow);
      await clickButton(flow, controls.back);
      return;
    }
    case 'finish':
      return finish(flow);
    case 'select':
      return selectEntry(flow, command.entry);
    case 'choose':
      return choose(flow, command);
    case 'confirm':
      flow.agreed.push({ choice: command.choice, option: command.option });
      return;
    case 'assign':
      return assign(flow, command);
    case 'dice':
      return dice(flow, command);
    case 'type':
      return type(flow, command.field, command.text);
    case 'click':
      return clickNamed(flow, command.name);
    case 'locked':
      return locked(flow, command);
    case 'see':
      return see(flow, command.texts, true);
    case 'gone':
      return see(flow, command.texts, false);
  }
}
