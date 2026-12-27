import { describe, expect, it } from 'vitest';

import type { AxNode } from './accessibility-tree.ts';
import { type DriverPage, type Flow, play, type PlayedCommand } from './flow-driver.ts';
import type { ReadyReport } from './preview-page.ts';

let ids = 0;

function node(role: string, name = '', more: Partial<AxNode> = {}, ...children: AxNode[]): AxNode {
  const state = { description: '', value: '', isChecked: false, isDisabled: false };
  return { role, name, ...state, id: (ids += 1), ...more, children };
}

const text = (content: string) => node('StaticText', content);
const from = (origin: string) => node('paragraph', '', {}, text('From '), text(origin));

type Option = { name: string; isChecked?: boolean; isDisabled?: boolean; description?: string; confirm?: string };

// A page with one step: two choices of the same name, and a question for some options.
function fakePage(options: Option[]) {
  let asked: Option | null = null;
  const nodes = new Map<number, Option>();
  const clicked: string[] = [];
  const report: ReadyReport = {
    kind: 'ready',
    tabs: [],
    workflow: { id: 'create', step: 'lantern', steps: [{ id: 'lantern', label: 'Lantern' }] },
    controls: { next: 'Next', back: 'Back', finish: 'Finish', choose: 'Choose', cancel: 'Cancel' },
  };
  const boxes = (names: Option[]) =>
    names.map((option) => {
      const { name, isChecked = false, isDisabled = false, description = '' } = option;
      const box = node('checkbox', name, { isChecked, isDisabled, description });
      nodes.set(box.id!, option);
      return box;
    });
  const tree = () =>
    asked
      ? node(
          'RootWebArea',
          '',
          {},
          node('alertdialog', asked.confirm!, {}, node('button', 'Cancel'), node('button', 'Choose')),
        )
      : node(
          'RootWebArea',
          '',
          {},
          node(
            'main',
            '',
            {},
            node('group', 'Talents', {}, from('Warden'), ...boxes(options)),
            node('group', 'Talents', {}, from('Seer'), ...boxes([{ name: 'Smoke' }])),
          ),
        );
  const page: DriverPage = {
    load: () => Promise.resolve(),
    ready: () => Promise.resolve(report),
    tree: () => Promise.resolve(tree()),
    click: ({ id, name }) => {
      clicked.push(name);
      if (asked) {
        if (name === 'Choose') {
          asked.isChecked = true;
        }
        asked = null;
        return Promise.resolve();
      }
      const option = nodes.get(id!)!;
      if (option.confirm && !option.isChecked) {
        asked = option;
      } else {
        option.isChecked = !option.isChecked;
      }
      return Promise.resolve();
    },
    press: () => Promise.resolve(),
    insert: () => Promise.resolve(),
    queueDice: () => Promise.resolve(),
  };
  const flow: Flow = {
    page,
    workflows: [],
    character: 'hero',
    newCharacter: '_new',
    locale: 'en',
    findTimeoutMs: 0,
    agreed: [],
    report,
  };
  return { flow, clicked, options };
}

const choose = (options: string[], origin: string | null = 'Warden'): PlayedCommand => ({
  op: 'choose',
  choice: 'Talents',
  from: origin ?? undefined,
  options,
});

const talents = (): Option[] => [
  { name: 'Climbing', isChecked: true },
  { name: 'Whistling' },
  { name: 'Nightwalking', confirm: 'Walk without a flame?' },
  { name: 'Bellringing', isDisabled: true, description: 'Wake a quarter. A blue lantern rings no bells.' },
];

describe('play', () => {
  it('ends with exactly the chosen options picked, clearing the others first', async () => {
    const { flow, clicked } = fakePage(talents());

    await play(flow, choose(['Whistling']));

    expect(clicked).toEqual(['Climbing', 'Whistling']);
  });

  it('says yes to a question only after confirm', async () => {
    const refused = fakePage(talents());
    await expect(play(refused.flow, choose(['Climbing', 'Nightwalking']))).rejects.toThrow(
      '"Nightwalking" asks first: "Walk without a flame?". Write confirm "Talents" "Nightwalking" before this line.',
    );
    expect(refused.clicked).toEqual(['Nightwalking', 'Cancel']);

    const allowed = fakePage(talents());
    await play(allowed.flow, { op: 'confirm', choice: 'Talents', option: 'Nightwalking' });
    await play(allowed.flow, choose(['Climbing', 'Nightwalking']));
    expect(allowed.clicked).toEqual(['Nightwalking', 'Choose']);
  });

  it('refuses a confirm for an option that asks nothing', async () => {
    const { flow } = fakePage(talents());
    await play(flow, { op: 'confirm', choice: 'Talents', option: 'Whistling' });

    await expect(play(flow, choose(['Whistling']))).rejects.toThrow('"Whistling" asks nothing');
  });

  it.each<[string, PlayedCommand, string]>([
    [
      'a locked option',
      choose(['Climbing', 'Bellringing']),
      'cannot be picked: Wake a quarter. A blue lantern rings no bells.',
    ],
    [
      'a missing option',
      choose(['Juggling']),
      '"Talents" has no option "Juggling", there are: "Climbing", "Whistling", "Nightwalking", "Bellringing".',
    ],
    [
      'two choices of the same name',
      choose(['Smoke'], null),
      'There are 2 choices "Talents", name one with from: "Warden", "Seer".',
    ],
    ['a missing choice', choose([], 'Tinker'), 'There is no choice "Talents" from "Tinker"'],
    [
      'an option that is not locked',
      { op: 'locked', choice: 'Talents', from: 'Warden', option: 'Whistling' },
      '"Whistling" is not locked.',
    ],
    [
      'another reason of a lock',
      { op: 'locked', choice: 'Talents', from: 'Warden', option: 'Bellringing', why: 'red' },
      'is locked for another reason',
    ],
    [
      'a click on a part of a name',
      { op: 'click', name: 'Bell' },
      'There is nothing "Bell" to click. There are: "Bellringing".',
    ],
    ['a missing text', { op: 'see', texts: ['Juggling'] }, 'The page does not show "Juggling".'],
    ['a text that is there', { op: 'gone', texts: ['From Seer'] }, 'The page shows "From Seer".'],
  ])('fails for %s', async (_, command, message) => {
    const { flow, clicked } = fakePage(talents());

    await expect(play(flow, command)).rejects.toThrow(message);
    expect(clicked).toEqual([]);
  });
});
