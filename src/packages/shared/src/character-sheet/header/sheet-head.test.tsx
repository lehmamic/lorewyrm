import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, type Ref, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import type {
  CharacterDraft,
  CharacterPlay,
  DerivedStats,
  HeaderBlock,
  PluginPack,
  SheetField,
} from '@lorewyrm/plugin-api';

import { AppCommandsProvider, useAppCommands } from '../../app-commands/app-commands-context';
import type { AppCommands } from '../../app-commands/create-app-commands';
import { Locale } from '../../i18n/locale';
import type { PluginHost } from '../../rule-engine/plugin-host';
import { PluginHostProvider } from '../../rule-engine/plugin-host-context';
import { Providers } from '../../test/render-app';
import { createTestPluginHost } from '../../test/test-plugin-host';
import { CharacterSheet } from '../character-sheet';
import { mergePatch, type PatchOf, type PlayPatch } from '../merge-patch';
import { SheetPlayProvider, type UndoableChange } from '../sheet-play';
import { type Head, HeadContext } from './head-context';

const label = (en: string, de = en) => ({ en, de });

const pack: PluginPack = {
  entries: [
    { id: 'tide:folk:reef', type: 'folk', name: label('Reefkin', 'Riffvolk') },
    { id: 'tide:condition:soaked', type: 'condition', name: label('Soaked', 'Durchnässt') },
    { id: 'tide:condition:weary', type: 'condition', name: label('Weary', 'Erschöpft') },
  ],
  values: {
    vigour: { label: label('Vigour', 'Lebenskraft') },
    might: { label: label('Might', 'Macht') },
    'dice.d8': { label: label('Tide dice', 'Gezeitenwürfel') },
    'marks.hold': { label: label('Holding on', 'Festhalten') },
    'marks.slip': { label: label('Slipping', 'Abgleiten') },
  },
  sheet: {
    header: {
      identity: 'who',
      progress: 'growth',
      hitPoints: 'health',
      atZero: 'brink',
      core: ['powers', 'states'],
    },
    rests: [
      {
        id: 'breather',
        label: label('Breather'),
        recharge: ['short-rest'],
        spend: { resource: 'dice.d8', restores: 'vigour', sides: 'sides', bonus: 'bonus' },
      },
      { id: 'night', label: label('Night'), recharge: ['short-rest', 'long-rest'] },
    ],
    sections: [
      {
        id: 'who',
        label: label('Who'),
        fields: [
          { id: 'folk', widget: 'entries', bind: 'entries.folk' },
          { id: 'calling', widget: 'text', bind: 'texts.calling' },
          { id: 'level', widget: 'number', bind: 'values.level', label: label('Level', 'Stufe') },
        ],
      },
      {
        id: 'growth',
        label: label('Growth'),
        fields: [{ id: 'xp', widget: 'experience', bind: 'values.xp', max: 'values.xp.next', label: label('Renown') }],
      },
      {
        id: 'health',
        label: label('Vigour', 'Lebenskraft'),
        fields: [
          { id: 'vigour', widget: 'hit-points', bind: 'resources.vigour', edit: 'override' },
          { id: 'dice', widget: 'resource-list', bind: 'resources.dice' },
        ],
      },
      {
        id: 'brink',
        label: label('The brink', 'Am Abgrund'),
        fields: [
          { id: 'marks', widget: 'resource-list', bind: 'resources.marks', marks: true, label: label('Brink marks') },
        ],
      },
      {
        id: 'powers',
        label: label('Powers', 'Kräfte'),
        fields: [
          { id: 'might', widget: 'stat', bind: 'values.might', edit: 'override' },
          { id: 'spark', widget: 'toggle', bind: 'values.spark', label: label('Spark', 'Funke') },
        ],
      },
      {
        id: 'states',
        label: label('States', 'Zustände'),
        fields: [
          {
            id: 'conditions',
            widget: 'conditions',
            bind: 'conditions',
            from: { types: ['condition'] },
            levels: { 'tide:condition:weary': 3 },
          },
        ],
      },
      {
        id: 'omens',
        area: 'header',
        label: label('Omens'),
        fields: [{ id: 'omen', widget: 'number', bind: 'values.might' }],
      },
    ],
  },
};

const hero: CharacterDraft = {
  systemId: 'tide',
  level: 2,
  values: { vigour: 12, might: 3, xp: 40 },
  choices: {},
  entries: [{ id: 'tide:folk:reef' }],
};

function statsOf(character: CharacterDraft, nextXp: number | null): DerivedStats {
  const overrides = character.play?.overrides ?? {};
  const resistances = Object.fromEntries(Object.entries(overrides).filter(([key]) => key.startsWith('resist.')));
  return {
    values: {
      ...resistances,
      level: character.level ?? 1,
      sides: 8,
      bonus: 1,
      might: overrides['might'] ?? character.values['might']!,
      spark: character.play?.values?.['spark'] ?? 0,
      xp: character.play?.values?.['xp'] ?? character.values['xp']!,
      'xp.current': 10,
      ...(nextXp === null ? {} : { 'xp.next': nextXp }),
    },
    texts: { calling: label('Tidecaller', 'Gezeitenrufer') },
    resources: {
      vigour: { max: overrides['vigour.max'] ?? character.values['vigour']! },
      'dice.d8': { max: 2, recharge: 'long-rest' },
      'marks.hold': { max: 3, recharge: 'long-rest' },
      'marks.slip': { max: 3, recharge: 'long-rest' },
    },
  };
}

type Control = { change: (patch: PlayPatch) => void };

type Options = {
  play?: CharacterPlay;
  canPlay?: boolean;
  locale?: Locale;
  nextXp?: number | null;
  hasFailed?: boolean;
  sheetPack?: PluginPack;
  head?: Head;
};

function Harness({
  play: initial = {},
  canPlay = true,
  sheetPack = pack,
  head,
  patches,
  ref,
  commands,
}: Options & { patches: PlayPatch[]; ref: Ref<Control>; commands: { current: AppCommands | null } }) {
  const [play, setPlay] = useState(initial);
  const saved = useRef(initial);
  const character = useMemo(() => ({ ...hero, play }), [play]);
  const sheetPlay = useMemo(() => {
    const change = (patch: PlayPatch) => {
      patches.push(patch);
      saved.current = mergePatch(saved.current, patch);
      setPlay(saved.current);
    };
    const changeWithUndo = ({ patch }: UndoableChange) => {
      change(typeof patch === 'function' ? patch(saved.current) : patch);
      return Promise.resolve(true);
    };
    const changeCurrent = (patchOf: PatchOf) => change(patchOf(saved.current));
    return { isFrozen: false, change, changeCurrent, changeWithUndo };
  }, [patches]);
  useImperativeHandle(ref, () => ({ change: sheetPlay.change }), [sheetPlay]);
  const appCommands = useAppCommands();
  useImperativeHandle(commands, () => appCommands, [appCommands]);

  return (
    <SheetPlayProvider value={canPlay ? sheetPlay : null}>
      <HeadContext value={head ?? null}>
        <CharacterSheet pack={sheetPack} pluginId="tide" character={character} />
      </HeadContext>
    </SheetPlayProvider>
  );
}

function renderHeader(options: Options = {}) {
  const { locale = Locale.English, nextXp = 100, hasFailed = false } = options;
  const patches: PlayPatch[] = [];
  const control = createRef<Control>();
  const commands = createRef<AppCommands>();
  const deriveStats: PluginHost['deriveStats'] = (_, character) =>
    hasFailed ? Promise.reject(new Error('broken')) : Promise.resolve(statsOf(character, nextXp));
  const host = createTestPluginHost({ deriveStats });
  const tree = (head: Head | undefined) => (
    <Providers locale={locale}>
      <PluginHostProvider createPluginHost={() => host}>
        <AppCommandsProvider>
          <Harness {...options} head={head} patches={patches} ref={control} commands={commands} />
        </AppCommandsProvider>
      </PluginHostProvider>
    </Providers>
  );
  const rendered = render(tree(options.head));
  const showHead = (head: Head) => rendered.rerender(tree(head));
  return { ...rendered, showHead, patches, control, commands };
}

const card = (name = 'Vigour') => screen.findByRole('region', { name });
const amountField = () => screen.getByRole('spinbutton', { name: 'Amount' });
const button = (name: string) => screen.getByRole('button', { name });
const announced = () => screen.getAllByRole('status').map((status) => status.textContent);

describe('CharacterSheet with a header', () => {
  it('shows who the character is, the way to the next level, the card, the rests and the core', async () => {
    const { container } = renderHeader();

    expect(await screen.findByRole('region', { name: 'Who' })).toHaveTextContent('Reefkin · Tidecaller · Level 2');
    const growth = screen.getByRole('region', { name: 'Growth' });
    expect(growth).toHaveTextContent('Level 2Level 340 of 100 XP');
    expect(within(growth).getByRole('progressbar', { name: 'Renown' })).toHaveAttribute(
      'aria-valuetext',
      '40 of 100 XP',
    );
    expect(await card()).toHaveTextContent(/Current12.*Maximum12.*Temporary/);
    expect(within(await card()).getByRole('group', { name: /^Tide dice: d8 · 2 of 2 left/ })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: /^Holding on/ })).not.toBeInTheDocument();
    expect(button('Breather')).toBeInTheDocument();
    expect(button('Night')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Powers' })).toHaveTextContent(/Might3/);
    expect(screen.getByRole('region', { name: 'States' })).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('shows nothing twice and keeps an unplaced header section below', async () => {
    renderHeader();
    await card();

    const headings = screen.getAllByRole('heading').map((heading) => heading.textContent);
    expect(headings).toEqual(['Who', 'Growth', 'Vigour', 'Powers', 'States', 'Omens']);
  });

  it('shows the section for 0 after the damage, moves the focus to the switch and announces it', async () => {
    const user = userEvent.setup();
    const { container, patches } = renderHeader();
    await card();

    await user.type(amountField(), '20');
    await user.tab();
    await user.click(button('Damage'));

    expect(patches).toEqual([{ used: { vigour: 12 }, values: { 'vigour.temp': null } }]);
    const brink = await card('The brink');
    expect(within(brink).getByRole('group', { name: /^Holding on: 0 of 3/ })).toBeInTheDocument();
    expect(within(brink).queryByText('Current')).not.toBeInTheDocument();
    expect(button('Show Vigour')).toHaveFocus();
    expect(announced()).toContain('Vigour: 0 of 12. The brink');
    await expectNoAxeViolations(container);
  });

  it('brings the card back when healing and leaves the marks as they were', async () => {
    const user = userEvent.setup();
    const { patches } = renderHeader({ play: { used: { vigour: 12 } } });
    await card('The brink');

    await user.click(screen.getByRole('checkbox', { name: 'Holding on: mark 1' }));
    await user.click(button('Show Vigour'));
    await user.type(amountField(), '5');
    await user.tab();
    await user.click(button('Heal'));

    expect(await card()).toHaveTextContent('Current5');
    expect(patches).toEqual([{ used: { 'marks.hold': 1 } }, { used: { vigour: 7 }, values: { 'vigour.temp': null } }]);
    expect(button('Heal')).toHaveFocus();
    await user.click(button('Show The brink'));
    expect(screen.getByRole('checkbox', { name: 'Holding on: mark 1' })).toBeChecked();
  });

  it('switches by hand above 0 and at 0, until the hit points cross 0', async () => {
    const user = userEvent.setup();
    const { control } = renderHeader();
    await card();

    await user.click(button('Show The brink'));
    expect(await card('The brink')).toBeInTheDocument();
    expect(button('Show Vigour')).toHaveFocus();

    act(() => control.current!.change({ used: { vigour: 12 } }));
    expect(await card('The brink')).toBeInTheDocument();
    act(() => control.current!.change({ used: { vigour: null } }));
    expect(await card()).toBeInTheDocument();

    act(() => control.current!.change({ used: { vigour: 12 } }));
    await user.click(button('Show Vigour'));
    expect(await card()).toHaveTextContent('Current0');
    act(() => control.current!.change({ used: { vigour: 6 } }));
    act(() => control.current!.change({ used: { vigour: 12 } }));
    expect(await card('The brink')).toBeInTheDocument();
  });

  it('takes no focus on load or when the change comes from elsewhere', async () => {
    const { control } = renderHeader({ play: { used: { vigour: 12 } } });
    await card('The brink');
    expect(document.body).toHaveFocus();

    act(() => control.current!.change({ used: { vigour: null } }));

    await card();
    expect(document.body).toHaveFocus();
  });

  it('suggests the higher temporary hit points and drops the offer when the card switches', async () => {
    const user = userEvent.setup();
    const { patches } = renderHeader({ play: { values: { 'vigour.temp': 5 } } });
    const bar = () => screen.getByRole('progressbar', { name: 'Vigour' });
    const offer = async () => {
      await user.type(amountField(), '3');
      await user.tab();
      await user.click(button('Set temporary'));
    };
    await card();
    expect(bar()).toHaveAttribute('aria-valuetext', '12 of 12, 5 temporary');

    await offer();
    expect(button('Use 5')).toHaveFocus();
    await user.click(button('Show The brink'));
    await user.click(button('Show Vigour'));
    expect(screen.queryByRole('button', { name: 'Use 5' })).not.toBeInTheDocument();
    expect(button('Show The brink')).toHaveFocus();
    expect(patches).toEqual([]);

    await offer();
    await user.click(button('Use 3'));
    expect(bar()).toHaveAttribute('aria-valuetext', '12 of 12, 3 temporary');
  });

  it('has no switch without anything to show at 0', async () => {
    renderHeader({
      sheetPack: {
        ...pack,
        sheet: {
          ...pack.sheet!,
          sections: pack.sheet!.sections.map((section) =>
            section.id === 'brink'
              ? {
                  ...section,
                  fields: [{ id: 'none', widget: 'resource-list', bind: 'resources.none', hideEmpty: true }],
                }
              : section,
          ),
        },
      },
      play: { used: { vigour: 12 } },
    });

    expect(await card()).toHaveTextContent('Current0');
    expect(screen.queryByRole('button', { name: /^Show / })).not.toBeInTheDocument();
    expect((await card()).querySelector('[style*="space-12) * 4.5"]')).not.toBeInTheDocument();
  });

  it.each([
    ['its other fields', 'resources.dice', ['Who', 'Growth', 'Powers', 'States', 'Omens', 'Vigour', 'The brink']],
    ['nothing', 'resources.none', ['Who', 'Growth', 'Powers', 'States', 'Omens', 'The brink']],
  ])('has no card when the hit point field is hidden and its section shows %s', async (_, bind, headings) => {
    renderHeader({
      sheetPack: {
        ...pack,
        sheet: {
          ...pack.sheet!,
          sections: pack.sheet!.sections.map((section) =>
            section.id === 'health'
              ? {
                  ...section,
                  fields: [
                    { id: 'vigour', widget: 'hit-points', bind: 'resources.vigour', hideEmpty: true },
                    { id: 'dice', widget: 'resource-list', bind, hideEmpty: true },
                  ],
                }
              : section,
          ),
        },
      },
      play: { overrides: { 'vigour.max': 0 } },
    });

    const brink = await screen.findByRole('region', { name: 'The brink' });
    expect(within(brink).getByRole('group', { name: /^Holding on: 0 of 3/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Heal' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('heading').map((heading) => heading.textContent)).toEqual(headings);
  });

  it('does not call a character without a calculation dying', async () => {
    renderHeader({ hasFailed: true });

    expect(await card()).toHaveTextContent('Current0');
    expect(screen.queryByRole('region', { name: 'The brink' })).not.toBeInTheDocument();
  });

  it('gives someone who may only read the switch and nothing to change', async () => {
    const user = userEvent.setup();
    renderHeader({ canPlay: false });
    await card();

    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add a condition' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Spark' })).toBeDisabled();
    expect(screen.getAllByRole('button').map((each) => each.textContent)).toEqual(['Show The brink', 'Spark']);
    await user.click(button('Show The brink'));
    expect(await card('The brink')).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('shows only the points at the highest level', async () => {
    renderHeader({ nextXp: null });

    expect(await screen.findByRole('region', { name: 'Growth' })).toHaveTextContent(/^Growth40 XP$/);
    expect(screen.queryByRole('progressbar', { name: 'Renown' })).not.toBeInTheDocument();
    expect(button('Add experience')).toBeInTheDocument();
  });

  it('registers each rest once', async () => {
    const { commands } = renderHeader();
    await card();

    expect(commands.current!.list().map(({ id }) => id)).toEqual(['character.rest.breather', 'character.rest.night']);
    expect(screen.getAllByRole('button', { name: 'Night' })).toHaveLength(1);
  });

  it('keeps everything editable', async () => {
    const user = userEvent.setup();
    const { patches } = renderHeader({ play: { used: { vigour: 2 } } });
    await card();
    const last = () => patches.at(-1);
    const save = async (opener: string, value: string, submit = 'Save') => {
      await user.click(button(opener));
      const field = within(screen.getByRole('dialog', { name: opener })).getByRole('spinbutton');
      await user.clear(field);
      await user.type(field, value);
      await user.click(button(submit));
    };

    await user.type(amountField(), '4');
    await user.tab();
    await user.click(button('Set temporary'));
    expect(last()).toEqual({ used: { vigour: 2 }, values: { 'vigour.temp': 4 } });
    await save('Change Maximum of Vigour', '20');
    expect(last()).toEqual({ overrides: { 'vigour.max': 20 } });
    await user.click(button('Change Maximum of Vigour'));
    await user.click(button('Use the calculated value'));
    expect(last()).toEqual({ overrides: { 'vigour.max': null } });
    await user.click(screen.getByRole('checkbox', { name: 'Tide dice: use 1' }));
    expect(last()).toEqual({ used: { 'dice.d8': 1 } });
    await save('Add experience', '7', 'Add');
    expect(last()).toEqual({ values: { xp: 47 } });
    await save('Change Might', '5');
    expect(last()).toEqual({ overrides: { might: 5 } });
    await user.click(button('Change Might'));
    await user.click(button('Use the calculated value'));
    expect(last()).toEqual({ overrides: { might: null } });
    await user.click(button('Spark'));
    expect(last()).toEqual({ values: { spark: 1 } });
    await user.click(button('Add a condition'));
    await user.click(screen.getByRole('button', { name: 'Weary' }));
    expect(last()).toEqual({ conditions: { 'tide:condition:weary': 1 } });
    await user.click(button('Raise Weary'));
    expect(last()).toEqual({ conditions: { 'tide:condition:weary': 2 } });
    await user.click(button('Lower Weary'));
    expect(last()).toEqual({ conditions: { 'tide:condition:weary': 1 } });
    await user.click(button('Weary'));
    expect(last()).toEqual({ conditions: { 'tide:condition:weary': null } });
    await user.keyboard('{Escape}');
    await user.click(button('Night'));
    expect(last()).toEqual({ used: { 'dice.d8': null } });
    await user.click(button('Breather'));
    expect(screen.getByRole('dialog', { name: 'Breather' })).toBeInTheDocument();
  });

  it('names the die in the dialog of the rest', async () => {
    const user = userEvent.setup();
    renderHeader();
    await card();

    await user.click(button('Breather'));

    expect(screen.getByRole('spinbutton', { name: 'Tide dice to spend' })).toHaveAccessibleDescription(
      '2 left, d8 each',
    );
  });

  it('names the die of the chosen rest when two rests spend the same dice', async () => {
    const user = userEvent.setup();
    const [breather, night] = pack.sheet!.rests!;
    const nap = { ...breather!, id: 'nap', label: label('Nap'), spend: { ...breather!.spend!, sides: 'xp.current' } };
    renderHeader({ sheetPack: { ...pack, sheet: { ...pack.sheet!, rests: [breather!, nap, night!] } } });
    await card();

    await user.click(button('Nap'));

    expect(screen.getByRole('spinbutton', { name: 'Tide dice to spend' })).toHaveAccessibleDescription(
      '2 left, d10 each',
    );
  });

  it.each([
    ['no spend', { rests: [{ id: 'night', label: label('Night'), recharge: ['long-rest'] }] }],
    [
      'no value for the sides',
      {
        rests: [
          {
            id: 'breather',
            label: label('Breather'),
            recharge: ['long-rest'],
            spend: { resource: 'dice.d8', restores: 'vigour', sides: 'unknown', bonus: 'bonus' },
          },
        ],
      },
    ],
  ])('shows the dice without a size when there is %s', async (_, rests) => {
    renderHeader({ sheetPack: { ...pack, sheet: { ...pack.sheet!, ...rests } } });

    expect(within(await card()).getByRole('group', { name: /^Tide dice: 2 of 2 left/ })).toBeInTheDocument();
  });

  it('shows the header in German', async () => {
    const { container } = renderHeader({ locale: Locale.German, play: { values: { 'vigour.temp': 3 } } });

    expect(await screen.findByRole('region', { name: 'Who' })).toHaveTextContent('Riffvolk · Gezeitenrufer · Stufe 2');
    const points = await card('Lebenskraft');
    expect(within(points).getByRole('group', { name: /^Gezeitenwürfel: W8 · / })).toBeInTheDocument();
    expect(points).toHaveTextContent(/Aktuell12.*Maximum12.*Temporär3/);
    expect(button('Am Abgrund anzeigen')).toBeInTheDocument();
    expect(button('Heilen')).toBeInTheDocument();
    expect(button('Schaden')).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('keeps the height of the card when its content changes, so that nothing below jumps', async () => {
    const height = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(320);
    const user = userEvent.setup();
    renderHeader();
    expect((await card()).querySelector('[style*="space-12) * 4.5"]')).toBeInTheDocument();

    await user.click(button('Show The brink'));

    expect((await card('The brink')).querySelector('[style*="320px"]')).toBeInTheDocument();
    height.mockRestore();
  });
});

const parts = { name: <h1>Aria Thorn</h1>, avatar: <img alt="Avatar" />, status: <p>Active</p> };

const threeValues: PluginPack = {
  ...pack,
  sheet: {
    ...pack.sheet!,
    header: {
      hitPoints: 'health',
      layout: {
        rows: [
          {
            columns: [
              { id: 'values', blocks: [{ section: 'powers' }] },
              { id: 'life', blocks: [{ part: 'hitPoints' }] },
            ],
          },
          { columns: [{ id: 'me', blocks: [{ part: 'avatar' }, { part: 'name' }] }] },
        ],
      },
    },
  },
};

const follows = (first: HTMLElement, second: HTMLElement) =>
  Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);

describe('head of a sheet', () => {
  let observed: ((entries: { contentRect: DOMRect }[]) => void)[] = [];
  let width = 0;

  beforeEach(() => {
    observed = [];
    width = 0;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: (entries: { contentRect: DOMRect }[]) => void) {
          observed.push(callback);
        }
        observe() {}
        disconnect() {}
      },
    );
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => width);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const resize = (next: number) => {
    width = next;
    act(() => observed.forEach((callback) => callback([{ contentRect: new DOMRect(0, 0, width, 0) }])));
  };

  it('places the parts of the app and says that it shows them until it goes away', async () => {
    const onHide = vi.fn();
    const onSheetHead = vi.fn(() => onHide);
    const { unmount, container } = renderHeader({ head: { parts, onSheetHead } });
    await card();

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('img', { name: 'Avatar' })).toBeInTheDocument();
    expect(follows(screen.getByRole('heading', { level: 1 }), screen.getByRole('region', { name: 'Who' }))).toBe(true);
    expect(follows(screen.getByRole('region', { name: 'Who' }), screen.getByText('Active'))).toBe(true);
    expect(follows(screen.getByText('Active'), screen.getByRole('region', { name: 'Growth' }))).toBe(true);
    expect(onSheetHead).toHaveBeenCalledOnce();
    await expectNoAxeViolations(container);

    unmount();
    expect(onHide).toHaveBeenCalledOnce();
  });

  it('follows the layout of the plugin and leaves out what it does not name', async () => {
    renderHeader({ head: { parts }, sheetPack: threeValues });
    await card();

    expect(
      follows(screen.getByRole('region', { name: 'Powers' }), screen.getByRole('region', { name: 'Vigour' })),
    ).toBe(true);
    expect(follows(screen.getByRole('region', { name: 'Vigour' }), screen.getByRole('heading', { level: 1 }))).toBe(
      true,
    );
    expect(screen.queryByText('Active')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Night' })).not.toBeInTheDocument();
  });

  it('keeps an amount being typed and the focus when the width changes the order', async () => {
    const user = userEvent.setup();
    width = 1100;
    renderHeader({
      head: { parts },
      sheetPack: {
        ...threeValues,
        sheet: {
          ...threeValues.sheet!,
          header: {
            ...threeValues.sheet!.header!,
            layout: { ...threeValues.sheet!.header!.layout!, compact: ['me', 'life', 'values'] },
          },
        },
      },
    });
    await card();
    await user.type(amountField(), '17');
    expect(follows(screen.getByRole('region', { name: 'Vigour' }), screen.getByRole('heading', { level: 1 }))).toBe(
      true,
    );

    resize(390);

    expect(follows(screen.getByRole('heading', { level: 1 }), screen.getByRole('region', { name: 'Vigour' }))).toBe(
      true,
    );
    expect(amountField()).toHaveValue('17');
    expect(amountField()).toHaveFocus();
  });

  it('gives the blocks below the first one the whole width only when the head has one column', async () => {
    const user = userEvent.setup();
    width = 1100;
    const { container } = renderHeader({
      head: { parts },
      sheetPack: {
        ...threeValues,
        sheet: {
          ...threeValues.sheet!,
          header: {
            hitPoints: 'health',
            layout: {
              rows: [
                {
                  columns: [
                    { id: 'me', blocks: [{ part: 'avatar' }, { part: 'name' }, { part: 'hitPoints' }] },
                    { id: 'values', blocks: [{ section: 'powers' }] },
                  ],
                },
              ],
            },
          },
        },
      },
    });
    await card();
    await user.type(amountField(), '17');
    const hasCellWith = (area: string) => container.querySelector(`[style*="${area}"]`) !== null;
    expect(hasCellWith("'avatar block1'")).toBe(true);

    resize(390);

    expect(hasCellWith("'block1 block1'")).toBe(true);
    expect(hasCellWith("'avatar block0'")).toBe(true);
    expect(follows(screen.getByRole('img', { name: 'Avatar' }), screen.getByRole('heading', { level: 1 }))).toBe(true);
    expect(follows(screen.getByRole('heading', { level: 1 }), screen.getByRole('region', { name: 'Vigour' }))).toBe(
      true,
    );
    expect(amountField()).toHaveValue('17');
    expect(amountField()).toHaveFocus();
  });

  it('keeps the input when a cover is set and removed', async () => {
    const user = userEvent.setup();
    const { showHead, container } = renderHeader({ head: { parts } });
    await card();
    await user.type(amountField(), '4');

    showHead({ parts: { ...parts, coverUrl: '/images/cover' } });
    expect(container.querySelector('img[src="/images/cover"]')).toBeInTheDocument();
    expect(amountField()).toHaveValue('4');

    showHead({ parts });
    expect(container.querySelector('img[src="/images/cover"]')).not.toBeInTheDocument();
    expect(amountField()).toHaveValue('4');
  });
});

const guarded: PluginPack = {
  ...pack,
  values: {
    ...pack.values,
    'resist.cold': { label: label('Cold') },
    'resist.fire': { label: label('Fire') },
    'immune.cold': { label: label('Poison') },
  },
  sheet: {
    header: {
      layout: { rows: [{ columns: [{ id: 'guard', width: 'narrow', blocks: [{ section: 'guard' }] }] }] },
    },
    sections: [
      {
        id: 'guard',
        label: label('Defenses'),
        fields: [
          {
            id: 'resist',
            widget: 'value-list',
            bind: 'values.resist',
            flags: true,
            hideEmpty: true,
            label: label('Resistances'),
          },
          {
            id: 'immune',
            widget: 'value-list',
            bind: 'values.ward',
            flags: true,
            hideEmpty: true,
            label: label('Immunities'),
          },
          { id: 'conditions', widget: 'conditions', bind: 'conditions', from: { types: ['condition'] } },
        ],
      },
    ],
  },
};

describe('defenses and conditions in one section of the head', () => {
  it('shows the kinds that have an entry and the active conditions', async () => {
    renderHeader({
      sheetPack: guarded,
      head: { parts },
      play: { overrides: { 'resist.cold': 1 }, conditions: { 'tide:condition:soaked': 1 } },
    });

    const section = await screen.findByRole('region', { name: 'Defenses' });
    expect(section).toHaveTextContent(/ResistancesCold/);
    expect(section).not.toHaveTextContent('Fire');
    expect(section).not.toHaveTextContent('Immunities');
    expect(within(section).getByRole('button', { name: 'Remove Soaked' })).toBeInTheDocument();
  });
});

const cardIn = (section: HTMLElement, name: string) => within(section).getByText(name).closest('div')!;

describe('a toggle beside values', () => {
  const powers = pack.sheet!.sections.find(({ id }) => id === 'powers')!;
  const withPowers = (section: Partial<typeof powers>): PluginPack => ({
    ...pack,
    sheet: {
      ...pack.sheet!,
      sections: pack.sheet!.sections.map((each) => (each === powers ? { ...powers, ...section } : each)) as NonNullable<
        PluginPack['sheet']
      >['sections'],
    },
  });
  const inGrid = withPowers({ layout: 'grid' });

  it.each([
    [Locale.English, 'Powers', 'Spark', 'Off', 'On'],
    [Locale.German, 'Kräfte', 'Funke', 'Aus', 'An'],
  ])('is a card with name and state in a grid, in %s', async (locale, section, name, off, on) => {
    const user = userEvent.setup();
    const { container, patches } = renderHeader({ sheetPack: inGrid, locale });
    const region = await screen.findByRole('region', { name: section });
    const toggle = within(region).getByRole('button', { name, pressed: false });

    expect(toggle).toHaveTextContent(`${name}${off}`);
    await user.click(toggle);
    expect(within(region).getByRole('button', { name, pressed: true })).toHaveTextContent(`${name}${on}`);
    await user.keyboard(' ');
    expect(within(region).getByRole('button', { name, pressed: false })).toHaveFocus();
    expect(patches).toEqual([{ values: { spark: 1 } }, { values: { spark: null } }]);
    await expectNoAxeViolations(container);
  });

  it('stays a card when the section also shows a text', async () => {
    const [might, spark] = powers.fields as [SheetField, SheetField];
    const calling: SheetField = { id: 'calling', widget: 'text', bind: 'texts.calling', label: label('Calling') };
    renderHeader({ sheetPack: withPowers({ layout: 'grid', fields: [might, calling, spark] }) });
    const region = await screen.findByRole('region', { name: 'Powers' });

    expect(within(region).getByRole('button', { name: 'Spark' })).toHaveTextContent('SparkOff');
  });

  it('shows only its state to someone who may only read', async () => {
    renderHeader({ sheetPack: inGrid, canPlay: false, play: { values: { spark: 1 } } });
    const region = await screen.findByRole('region', { name: 'Powers' });

    expect(within(region).queryByRole('button', { name: 'Spark' })).not.toBeInTheDocument();
    expect(cardIn(region, 'Spark')).toHaveTextContent('SparkOn');
  });

  it.each([
    ['in another layout', withPowers({ layout: 'columns' })],
    [
      'without a value beside it',
      withPowers({ layout: 'grid', fields: [powers.fields.find(({ widget }) => widget === 'toggle')!] }),
    ],
  ])('stays a chip %s', async (_, sheetPack) => {
    renderHeader({ sheetPack });
    const region = await screen.findByRole('region', { name: 'Powers' });

    expect(within(region).getByRole('button', { name: 'Spark' })).toHaveTextContent(/^Spark$/);
  });
});

const guardedApart = (blocks: HeaderBlock[]): PluginPack => ({
  ...guarded,
  sheet: {
    header: { layout: { rows: [{ columns: [{ id: 'guard', blocks }] }] } },
    sections: [
      { id: 'guard', label: label('Defenses'), fields: guarded.sheet!.sections[0]!.fields.slice(0, 2) },
      { id: 'states', label: label('States'), fields: guarded.sheet!.sections[0]!.fields.slice(2) },
      { id: 'powers', label: label('Powers'), fields: [{ id: 'might', widget: 'stat', bind: 'values.might' }] },
    ],
  },
});

describe('framed sections that follow each other in a column', () => {
  const together: HeaderBlock[] = [{ section: 'guard' }, { section: 'states' }, { section: 'powers' }];
  const withResistance = { overrides: { 'resist.cold': 1 } };
  const boxOf = (name: string) => screen.getByRole('region', { name }).parentElement!;

  it.each<[string, HeaderBlock[]]>([
    ['a column', together],
    ['a column with the avatar', [{ part: 'avatar' }, ...together]],
  ])('share one box in %s, without what has no frame', async (_, blocks) => {
    const { container } = renderHeader({ sheetPack: guardedApart(blocks), head: { parts }, play: withResistance });
    await screen.findByRole('region', { name: 'Defenses' });

    expect(boxOf('Defenses')).toBe(boxOf('States'));
    expect(boxOf('Defenses')).not.toContainElement(screen.getByRole('region', { name: 'Powers' }));
    expect([...boxOf('States').children]).toEqual([
      screen.getByRole('region', { name: 'Defenses' }),
      screen.getByRole('region', { name: 'States' }),
    ]);
    await expectNoAxeViolations(container);
  });

  it('keep boxes of their own when something else stands between them', async () => {
    renderHeader({
      sheetPack: guardedApart([{ section: 'guard' }, { section: 'powers' }, { section: 'states' }]),
      head: { parts },
      play: withResistance,
    });
    await screen.findByRole('region', { name: 'Defenses' });

    expect(boxOf('Defenses')).not.toBe(boxOf('States'));
  });

  it.each<[string, HeaderBlock[]]>([
    ['a column', together],
    ['a column with the avatar', [{ part: 'avatar' }, ...together]],
    ['a frame of its own', [{ section: 'guard' }, { section: 'powers' }, { section: 'states' }]],
  ])('leave one alone in its box and keep its open dialog when the other appears in %s', async (_, blocks) => {
    const user = userEvent.setup();
    const { control } = renderHeader({ sheetPack: guardedApart(blocks), head: { parts } });
    await screen.findByRole('region', { name: 'States' });
    expect(screen.queryByRole('region', { name: 'Defenses' })).not.toBeInTheDocument();
    expect(boxOf('States').children).toHaveLength(1);

    await user.click(button('Add a condition'));
    const dialog = await screen.findByRole('dialog');
    act(() => control.current!.change(withResistance));

    expect(await screen.findByText('Cold')).toBeInTheDocument();
    expect(dialog).toBeInTheDocument();
  });
});
