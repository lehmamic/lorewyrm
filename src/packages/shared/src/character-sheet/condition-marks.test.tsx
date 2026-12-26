import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { TooltipProvider } from '@lorewyrm/design-system';
import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import type { PluginPack, SheetField } from '@lorewyrm/plugin-api';

import { CompendiumPeekContext } from '../compendium/compendium-peek-context';
import { Locale } from '../i18n/locale';
import { createRuleEntries, type RuleEntryLoader } from '../rule-engine/rule-entries/create-rule-entries';
import { RuleEntriesContext } from '../rule-engine/rule-entries/rule-entries-context';
import type { RuleEntry } from '../rule-engine/rule-entries/rule-entry';
import { findUndoButton } from '../test/find-undo-button';
import { Providers } from '../test/render-app';
import { ConditionMarks } from './condition-marks';
import { removeConditions } from './condition-removal';
import { type ActiveCondition, conditionFieldOf, useConditionCatalog } from './use-condition-catalog';
import { useLocalSheetPlay } from './use-local-sheet-play';

const condition = (key: string, en: string, de: string) => ({
  id: `demo:condition:${key}`,
  type: 'condition',
  name: { en, de },
});

const field: SheetField = {
  id: 'conditions',
  widget: 'conditions',
  bind: 'play.conditions',
  from: { types: ['condition'] },
  levels: { 'demo:condition:weary': 3 },
  icons: { 'demo:condition:weary': { name: 'moon' }, 'demo:condition:dazed': { path: 'M4 4l16 16' } },
};

const pack: PluginPack = {
  entries: [
    { ...condition('dazed', 'Dazed', 'Benommen'), replaces: ['demo:condition:dizzy'] },
    condition('weary', 'Weary', 'Erschöpft'),
    condition('mute', 'Mute', 'Stumm'),
  ],
  sheet: { sections: [{ id: 'state', label: { en: 'State' }, fields: [field] }] },
};

const emptyLoader: RuleEntryLoader = { byFilter: () => Promise.resolve([]), byIds: () => Promise.resolve([]) };

type HarnessProps = {
  initial: readonly ActiveCondition[];
  rules: PluginPack;
  canChange: boolean;
  onChange: (entryId: string, level: number) => void;
};

function Harness({ initial, rules, canChange, onChange }: HarnessProps) {
  const catalog = useConditionCatalog(rules, conditionFieldOf(rules));
  const [conditions] = useState(() => ({
    conditions: Object.fromEntries(initial.map(({ entryId, level }) => [entryId, level])),
  }));
  const { values, play } = useLocalSheetPlay({ initial: conditions });
  const active = Object.entries(values.conditions ?? {}).map(([entryId, level]) => ({ entryId, level }));
  const change = (entryId: string, level: number) => {
    onChange(entryId, level);
    play.change({ conditions: { [entryId]: level > 0 ? level : null } });
  };

  return (
    <ConditionMarks
      label="Conditions"
      active={active}
      catalog={catalog}
      {...(canChange
        ? { onChange: change, onRemove: (removal) => removeConditions(play, removal) }
        : { onChange: undefined })}
    />
  );
}

type Options = {
  active?: readonly ActiveCondition[];
  rules?: PluginPack;
  canChange?: boolean;
  loader?: RuleEntryLoader;
  replaced?: ReadonlyMap<string, string>;
  locale?: Locale;
  hasPeek?: boolean;
};

async function setUp({
  active = [],
  rules = pack,
  canChange = true,
  loader = emptyLoader,
  replaced,
  locale = Locale.English,
  hasPeek = true,
}: Options = {}) {
  const onChange = vi.fn();
  const open = vi.fn();
  const entries = createRuleEntries(rules, loader, replaced);
  const { container } = render(
    <Providers locale={locale}>
      <TooltipProvider>
        <RuleEntriesContext value={entries}>
          <CompendiumPeekContext value={hasPeek ? { campaignId: null, open } : null}>
            <p>ready</p>
            <Harness initial={active} rules={rules} canChange={canChange} onChange={onChange} />
          </CompendiumPeekContext>
        </RuleEntriesContext>
      </TooltipProvider>
    </Providers>,
  );

  await screen.findByText('ready');

  return { container, onChange, open, user: userEvent.setup() };
}

const button = (name: string) => screen.getByRole('button', { name });
const marks = () => within(screen.getByRole('list', { name: 'Conditions' }));
const overview = () => within(screen.getByRole('dialog', { name: 'Conditions' }));
const tile = (name: string) => overview().getByRole('button', { name });
const iconOf = (name: string) => tile(name).querySelector('svg:not(.lucide-check)')!;

describe('ConditionMarks', () => {
  it('switches several conditions on and off in one opening and keeps the same button', async () => {
    const { user, onChange, container } = await setUp();
    const opener = button('Add a condition');
    expect(screen.queryByText('—')).not.toBeInTheDocument();

    await user.click(opener);
    await user.click(await overview().findByRole('button', { name: 'Dazed' }));
    await user.click(tile('Mute'));

    expect(tile('Dazed')).toHaveAttribute('aria-pressed', 'true');
    expect(tile('Mute')).toHaveAttribute('aria-pressed', 'true');
    expect(tile('Weary')).toHaveAttribute('aria-pressed', 'false');
    expect(opener).toHaveAccessibleName('Change conditions');
    await expectNoAxeViolations(container);
    await expectNoAxeViolations(screen.getByRole('dialog'));

    await user.click(tile('Mute'));
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() => expect(opener).toHaveFocus());
    expect(button('Change conditions')).toBe(opener);
    expect(onChange.mock.calls).toEqual([
      ['demo:condition:dazed', 1],
      ['demo:condition:mute', 1],
      ['demo:condition:mute', 0],
    ]);
  });

  it('returns the focus after a click outside', async () => {
    const { user } = await setUp();

    await user.click(button('Add a condition'));
    await screen.findByRole('dialog');
    await user.click(document.body);

    await waitFor(() => expect(button('Add a condition')).toHaveFocus());
  });

  it('goes up and down through the levels to off without losing a quick click', async () => {
    const { user, onChange } = await setUp();
    await user.click(button('Add a condition'));
    const raise = await overview().findByRole('button', { name: 'Raise Weary' });

    await user.tripleClick(raise);
    expect(marks().getByRole('button', { name: 'Details of Weary 3' })).toBeInTheDocument();
    expect(overview().getByText('Weary: level 3 of 3')).toBeInTheDocument();
    expect(raise).toHaveAttribute('aria-disabled', 'true');

    await user.dblClick(button('Lower Weary'));
    await user.click(button('Lower Weary'));

    expect(overview().getByText('Weary: off')).toBeInTheDocument();
    expect(tile('Weary')).toHaveAttribute('aria-pressed', 'false');
    expect(onChange.mock.calls.map(([, level]) => level)).toEqual([1, 2, 3, 2, 1, 0]);
  });

  it('shows the built-in icon, the own shape and the neutral icon', async () => {
    const { user } = await setUp();

    await user.click(button('Add a condition'));
    await overview().findByRole('button', { name: 'Weary' });

    expect(iconOf('Weary')).toHaveClass('lucide-moon');
    expect(iconOf('Dazed').querySelector('path')).toHaveAttribute('d', 'M4 4l16 16');
    expect(iconOf('Mute')).toHaveClass('lucide-circle-dashed');
  });

  it('shows the neutral icon for a pack without icons', async () => {
    const plain = { ...field, icons: undefined };
    const { user } = await setUp({
      rules: { ...pack, sheet: { sections: [{ id: 'state', label: { en: 'State' }, fields: [plain] }] } },
    });

    await user.click(button('Add a condition'));
    await overview().findByRole('button', { name: 'Weary' });

    expect(iconOf('Weary')).toHaveClass('lucide-circle-dashed');
  });

  it('shows a condition that is not offered and keeps its place when it is switched off', async () => {
    const { user, onChange } = await setUp({ active: [{ entryId: 'demo:condition:gone', level: 1 }] });
    expect(marks().getByText('demo:condition:gone')).toBeInTheDocument();

    await user.click(button('Change conditions'));
    await user.click(await overview().findByRole('button', { name: 'demo:condition:gone' }));

    expect(tile('demo:condition:gone')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByRole('list', { name: 'Conditions' })).not.toBeInTheDocument();
    expect(onChange.mock.calls).toEqual([['demo:condition:gone', 0]]);
  });

  it('changes a replaced condition under the id it is saved with', async () => {
    const { user, onChange } = await setUp({ active: [{ entryId: 'demo:condition:dizzy', level: 1 }] });
    expect(marks().getByText('Dazed')).toBeInTheDocument();

    await user.click(button('Change conditions'));
    await user.click(await overview().findByRole('button', { name: 'Dazed' }));

    expect(onChange.mock.calls).toEqual([['demo:condition:dizzy', 0]]);
    expect(tile('Dazed')).toHaveAttribute('aria-pressed', 'false');
  });

  it('switches off both ids of a condition that is saved twice', async () => {
    const { user, onChange } = await setUp({
      active: [
        { entryId: 'demo:condition:dizzy', level: 1 },
        { entryId: 'demo:condition:dazed', level: 1 },
      ],
    });
    expect(marks().getAllByRole('listitem')).toHaveLength(1);

    await user.click(button('Change conditions'));
    await user.click(await overview().findByRole('button', { name: 'Dazed' }));

    expect(onChange.mock.calls).toEqual([
      ['demo:condition:dazed', 0],
      ['demo:condition:dizzy', 0],
    ]);
  });

  it('keeps levels and icon of a condition that a content pack renamed', async () => {
    const tired: RuleEntry = {
      entry: condition('tired', 'Tired', 'Müde'),
      isOpen: true,
      isInCompendium: true,
      replacedIds: ['demo:condition:weary'],
    };
    const { user } = await setUp({
      loader: { byFilter: () => Promise.resolve([tired]), byIds: () => Promise.resolve([tired]) },
      replaced: new Map([['demo:condition:weary', 'demo:condition:tired']]),
    });

    await user.click(button('Add a condition'));
    await overview().findByRole('button', { name: 'Tired' });

    expect(iconOf('Tired')).toHaveClass('lucide-moon');
    await user.dblClick(button('Raise Tired'));
    expect(overview().getByText('Tired: level 2 of 3')).toBeInTheDocument();
  });

  it('prefers what the plugin says about the current id over a former one', async () => {
    const both: SheetField = {
      ...field,
      levels: { 'demo:condition:dizzy': 5, 'demo:condition:dazed': 2 },
      icons: { 'demo:condition:dizzy': { name: 'moon' }, 'demo:condition:dazed': { path: 'M4 4l16 16' } },
    };
    const { user } = await setUp({
      rules: { ...pack, sheet: { sections: [{ id: 'state', label: { en: 'State' }, fields: [both] }] } },
    });

    await user.click(button('Add a condition'));
    await user.click(await overview().findByRole('button', { name: 'Raise Dazed' }));

    expect(iconOf('Dazed').querySelector('path')).toHaveAttribute('d', 'M4 4l16 16');
    expect(overview().getByText('Dazed: level 1 of 2')).toBeInTheDocument();
  });

  it('says that the conditions load and offers a retry when that fails', async () => {
    let fail: () => void = () => undefined;
    const byFilter = vi
      .fn<RuleEntryLoader['byFilter']>()
      .mockImplementationOnce(() => new Promise((_, reject) => (fail = () => reject(new Error('offline')))))
      .mockResolvedValue([]);
    const { user } = await setUp({
      active: [{ entryId: 'demo:condition:mute', level: 1 }],
      loader: { ...emptyLoader, byFilter },
    });

    await user.click(button('Change conditions'));
    expect(overview().getByRole('status', { name: 'Loading' })).toBeInTheDocument();
    expect(tile('Mute')).toHaveAttribute('aria-pressed', 'true');

    fail();
    await user.click(await overview().findByRole('button', { name: 'Try again' }));

    expect(await overview().findByRole('button', { name: 'Weary' })).toBeInTheDocument();
    expect(overview().queryByText('The conditions could not be loaded')).not.toBeInTheDocument();
  });

  it('opens the description from a mark', async () => {
    const { user, open } = await setUp({ active: [{ entryId: 'demo:condition:weary', level: 2 }] });

    await user.click(marks().getByRole('button', { name: 'Details of Weary 2' }));

    expect(open).toHaveBeenCalledWith('demo:condition:weary');
  });

  it('has no button on a mark without a peek around it', async () => {
    await setUp({ active: [{ entryId: 'demo:condition:weary', level: 2 }], hasPeek: false, canChange: false });

    expect(marks().getByText('Weary 2')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('gives someone who may only read the marks and no button for the overview', async () => {
    const { container } = await setUp({ active: [{ entryId: 'demo:condition:mute', level: 1 }], canChange: false });

    expect(screen.getAllByRole('button').map((one) => one.getAttribute('aria-label'))).toEqual(['Details of Mute']);
    await expectNoAxeViolations(container);
  });

  const two = [
    { entryId: 'demo:condition:mute', level: 1 },
    { entryId: 'demo:condition:weary', level: 2 },
  ];

  it('removes a condition at its mark and brings it back with its level on undo', async () => {
    const { user, container } = await setUp({ active: two });
    await expectNoAxeViolations(container);

    await user.click(button('Remove Weary 2'));

    expect(marks().queryByText('Weary 2')).not.toBeInTheDocument();
    expect(marks().getByText('Mute')).toBeInTheDocument();
    expect(await screen.findByText('Weary 2 removed')).toBeInTheDocument();

    await user.click(await findUndoButton());

    expect(marks().getByText('Weary 2')).toBeInTheDocument();
  });

  it('moves the focus to the next mark, else to the one before, else to the button that adds', async () => {
    const { user } = await setUp({ active: [...two, { entryId: 'demo:condition:dazed', level: 1 }] });
    const order = marks()
      .getAllByRole('button', { name: /^Remove / })
      .map((one) => one.getAttribute('aria-label')!);

    await user.click(button(order[1]!));
    expect(button(order[2]!)).toHaveFocus();

    await user.click(button(order[2]!));
    expect(button(order[0]!)).toHaveFocus();

    await user.click(button(order[0]!));
    expect(button('Add a condition')).toHaveFocus();
  });

  it('removes a condition that is saved twice under both ids', async () => {
    const { user } = await setUp({
      active: [
        { entryId: 'demo:condition:dizzy', level: 1 },
        { entryId: 'demo:condition:dazed', level: 1 },
      ],
    });

    await user.click(button('Remove Dazed'));

    expect(screen.queryByRole('list', { name: 'Conditions' })).not.toBeInTheDocument();
  });

  it('speaks German', async () => {
    const { user } = await setUp({ locale: Locale.German, active: [{ entryId: 'demo:condition:weary', level: 1 }] });

    expect(button('Details zu Erschöpft 1')).toBeInTheDocument();
    expect(button('Erschöpft 1 entfernen')).toBeInTheDocument();
    await user.click(button('Zustände ändern'));

    expect(await screen.findByRole('button', { name: 'Erschöpft erhöhen' })).toBeInTheDocument();
    expect(screen.getByText('Erschöpft: Stufe 1 von 3')).toBeInTheDocument();
  });
});
