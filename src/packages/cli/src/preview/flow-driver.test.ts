import { describe, expect, it } from 'vitest';

import type { AxNode } from './accessibility-tree.ts';
import { type DriverPage, type Flow, play, type PlayedCommand, requireNoDialog } from './flow-driver.ts';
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

// A page with a choice of numbers, whose lists open on a click. asks raises a question for a number.
function numbersPage({ asks = false } = {}) {
  const values = new Map([
    ['Nerve', 'Not assigned'],
    ['Wit', '+2'],
  ]);
  let opened: string | null = null;
  let isAsking = false;
  const { flow } = fakePage([]);
  const tree = () => {
    const fields = [...values].map(([name, value]) => node('combobox', name, { value }));
    const list = opened ? ['Not assigned', '+1'].map((name) => node('option', name)) : [];
    const dialog = isAsking
      ? [node('alertdialog', 'Train it?', {}, node('button', 'Cancel'), node('button', 'Choose'))]
      : [];
    return node('RootWebArea', '', {}, node('main', '', {}, node('group', 'Gifts', {}, ...fields)), ...list, ...dialog);
  };
  flow.page = {
    ...flow.page,
    tree: () => Promise.resolve(tree()),
    click: ({ role, name }) => {
      if (role === 'combobox') {
        opened = name;
      } else if (role === 'option') {
        isAsking = asks;
        values.set(opened!, name);
        opened = null;
      }
      return Promise.resolve();
    },
    press: () => {
      opened = null;
      return Promise.resolve();
    },
  };
  return { flow, values };
}

describe('play on a list that hides options', () => {
  function hidingPage() {
    let isReopened = false;
    let isClosedOpen = false;
    const clicked: string[] = [];
    const tree = () =>
      node(
        'main',
        '',
        {},
        node(
          'group',
          'Talents',
          {},
          node('checkbox', 'Climbing', { isChecked: true }),
          ...(isReopened
            ? [node('button', 'Not available (1)', isClosedOpen ? { isExpanded: true } : {})]
            : [node('button', 'Change selection')]),
          ...(isClosedOpen ? [node('checkbox', 'Soot step', { isDisabled: true, description: 'Too early.' })] : []),
        ),
      );
    const { flow } = fakePage([]);
    flow.page = {
      ...flow.page,
      tree: () => Promise.resolve(tree()),
      click: ({ name }) => {
        clicked.push(name);
        isReopened ||= name === 'Change selection';
        isClosedOpen ||= name.startsWith('Not available');
        return Promise.resolve();
      },
    };
    return { flow, clicked };
  }

  it('opens the collapsed list and its closed section to read a lock', async () => {
    const { flow, clicked } = hidingPage();

    await play(flow, { op: 'locked', choice: 'Talents', option: 'Soot step', why: 'Too early.' });

    expect(clicked).toEqual(['Change selection', 'Not available (1)']);
  });

  it('opens nothing when the option is shown', async () => {
    const { flow, clicked } = hidingPage();

    await play(flow, { op: 'choose', choice: 'Talents', options: ['Climbing'] });

    expect(clicked).toEqual([]);
  });
});

describe('play on a choice of numbers', () => {
  it.each<[string, PlayedCommand, string]>([
    ['choose', { op: 'choose', choice: 'Gifts', options: ['+1'] }, '"Gifts" hands out numbers, use assign.'],
    ['choose without options', { op: 'choose', choice: 'Gifts', options: [] }, '"Gifts" has no option to clear.'],
    ['locked without a reason', { op: 'locked', choice: 'Gifts', option: 'Nerve' }, 'name the reason of its lock'],
  ])('refuses %s', async (_, command, message) => {
    const { flow, values } = numbersPage();

    await expect(play(flow, command)).rejects.toThrow(message);
    expect([...values.values()]).toEqual(['Not assigned', '+2']);
  });

  it('finds a dialog that is still open', async () => {
    const { flow } = numbersPage({ asks: true });
    await expect(requireNoDialog(flow)).resolves.toBeUndefined();

    await play(flow, { op: 'click', name: 'Nerve' });
    await play(flow, { op: 'click', name: '+1' });

    await expect(requireNoDialog(flow)).rejects.toThrow('The script ends while the dialog "Train it?" is open.');
  });
});

describe('play on a step with rows and a card', () => {
  function steppedPage({ isStuck = false } = {}) {
    const open = { picker: false, row: false };
    let entry = 'Warden';
    let colour = '';
    const clicked: string[] = [];
    const radio = (name: string, isChecked: boolean) => node('radio', name, { isChecked });
    const tree = () =>
      node(
        'main',
        '',
        {},
        ...(open.picker
          ? [
              node('radiogroup', 'Lantern', {}, radio('Warden', entry === 'Warden'), radio('Seer', entry === 'Seer')),
              node('button', `Keep ${entry}`),
            ]
          : [
              node('region', entry, {}, node('button', `Change ${entry}`)),
              node(
                'group',
                'Features and choices',
                {},
                node('heading', 'Flame', {}, node('button', 'Flame', { id: -1, isExpanded: open.row })),
                ...(open.row
                  ? [node('group', 'Colour', {}, radio('Red', colour === 'Red'), radio('Blue', colour === 'Blue'))]
                  : []),
              ),
            ]),
      );
    const { flow } = fakePage([]);
    flow.workflows = [
      {
        id: 'create',
        kind: 'create',
        label: { en: 'Create' },
        steps: [{ id: 'lantern', kind: 'select-entry', label: { en: 'Lantern' } }],
      },
    ];
    flow.page = {
      ...flow.page,
      tree: () => Promise.resolve(tree()),
      click: ({ role, name }) => {
        clicked.push(name);
        if (name === `Change ${entry}`) {
          open.picker = true;
        } else if (name === `Keep ${entry}`) {
          open.picker = false;
        } else if (name === 'Flame') {
          open.row = !open.row && !isStuck;
        } else if (role === 'radio' && open.picker) {
          entry = name;
          open.picker = false;
        } else if (role === 'radio') {
          colour = name;
        }
        return Promise.resolve();
      },
    };
    return { flow, clicked };
  }

  it('takes a selected entry as it is, and changes the card for another one', async () => {
    const { flow, clicked } = steppedPage();

    await play(flow, { op: 'select', entry: 'Warden' });
    expect(clicked).toEqual([]);

    await play(flow, { op: 'select', entry: 'Seer' });
    expect(clicked).toEqual(['Change Warden', 'Seer']);
  });

  it('opens a closed row for its choice', async () => {
    const { flow, clicked } = steppedPage();

    await play(flow, { op: 'choose', choice: 'Colour', options: ['Blue'] });

    expect(clicked).toEqual(['Flame', 'Blue']);
  });

  it('finds a text of a closed row that has to be gone', async () => {
    const { flow } = steppedPage();
    flow.findTimeoutMs = 100;

    await expect(play(flow, { op: 'gone', texts: ['Blue'] })).rejects.toThrow('The page shows "Blue".');
    await play(flow, { op: 'gone', texts: ['Green'] });
  });

  it('gives up on a row that does not open', async () => {
    const { flow } = steppedPage({ isStuck: true });

    await expect(play(flow, { op: 'gone', texts: ['Blue'] })).rejects.toThrow('"Flame" does not open.');
  });

  it('reads the picker behind the card and closes it again', async () => {
    const { flow, clicked } = steppedPage();

    await expect(play(flow, { op: 'locked', choice: 'Lantern', option: 'Seer' })).rejects.toThrow('is not locked');
    expect(clicked).toEqual(['Flame', 'Change Warden']);
  });
});
