import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import type { SheetField } from '@lorewyrm/plugin-api';

import { CanRollProvider } from '../../rolls/can-roll-context';
import { Providers } from '../../test/render-app';
import { type SheetPlay, SheetPlayProvider } from '../sheet-play';
import { StatWidget } from './stat-widget';
import type { WidgetProps } from './widget-props';

const frozen: SheetPlay = { isFrozen: true, change: vi.fn(), changeCurrent: vi.fn(), changeWithUndo: vi.fn() };
const editable: SheetPlay = { ...frozen, isFrozen: false };

async function renderCard(edit: SheetField['edit'], play: SheetPlay | null): Promise<string> {
  const character = { systemId: 'x', values: { ward: 120 }, choices: {}, entries: [] };
  const field: SheetField = { id: 'ward', widget: 'number', bind: 'values.ward', edit };
  const props = {
    field,
    label: 'Ward',
    character,
    pack: { entries: [] },
    data: { stats: { values: {} }, rolls: [], hasFailed: false },
    source: { character, stats: { values: {} } },
  } as unknown as WidgetProps;
  const { container, unmount } = render(
    <Providers>
      <SheetPlayProvider value={play}>
        <StatWidget {...props} />
      </SheetPlayProvider>
    </Providers>,
  );
  expect(await screen.findByText('120')).toBeVisible();
  const card = container.innerHTML;
  unmount();
  return card;
}

it.each<[string, SheetField['edit'], SheetPlay | null]>([
  ['a value of a read only sheet', 'play', null],
  ['an override of a read only sheet', 'override', null],
  ['an override of a frozen character', 'override', frozen],
])('keeps no room for an action on %s', async (_, edit, play) => {
  expect(await renderCard(edit, play)).toBe(await renderCard(undefined, play));
});

it.each<[string, SheetField['edit'], SheetPlay]>([
  ['a value', 'play', editable],
  ['an override', 'override', editable],
  ['a value of a frozen character', 'play', frozen],
])('offers to change %s', async (_, edit, play) => {
  expect(await renderCard(edit, play)).toContain('Change Ward');
});

function renderRollCard(
  widget: SheetField['widget'],
  score: number,
  { isDense = false, modifier = 2, canRoll = true } = {},
) {
  const character = { systemId: 'x', values: { ward: score }, choices: {}, entries: [] };
  const field: SheetField = { id: 'ward', widget, bind: 'values.ward', roll: 'ward' };
  const circumstance = { tone: 'favorable' as const, label: 'Advantage', short: 'A', reason: 'Alert' };
  const roll = { id: 'ward', type: 'check' as const, modifier: 2, dice: '1d20+2', text: '1d20+2', circumstance };
  const props = {
    field,
    isDense,
    label: 'Ward',
    character,
    pack: { entries: [] },
    source: { character, stats: { values: { wardModifier: modifier } } },
    data: { stats: { values: {} }, rolls: [roll], hasFailed: false },
  } as unknown as WidgetProps;
  render(
    <Providers>
      <CanRollProvider value={canRoll}>
        <StatWidget {...props} />
      </CanRollProvider>
    </Providers>,
  );
}

it.each([
  ['stays text on a dense display', true],
  ['rolls on the sheet', false],
])('a card that names a roll %s', async (_, isDense) => {
  renderRollCard('stat', 14, { isDense });

  expect(await screen.findByText('14')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Roll Ward: 1d20+2' }) === null).toBe(isDense);
  expect(screen.queryByText('+2', { ignore: 'button' }) === null).toBe(!isDense);
});

it.each([
  ['in place of the modifier', 2, 0],
  ['beside another modifier', 5, 1],
])('keeps a score that equals the bonus of the roll and rolls %s', async (_, modifier, shownModifiers) => {
  renderRollCard('stat', 2, { modifier });

  expect(await screen.findByText('2')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Roll Ward: 1d20+2' })).toBeVisible();
  expect(screen.queryAllByText(/\+\d/, { ignore: 'button' })).toHaveLength(shownModifiers);
});

it.each<[string, SheetField['widget'], number, string]>([
  ['in place of the value', 'number', 2, '+2'],
  ['in place of the modifier', 'stat', 14, '14'],
  ['beside another value', 'number', 7, '7'],
])('shows the bonus once as text %s when nobody rolls here', async (_, widget, score, shown) => {
  renderRollCard(widget, score, { canRoll: false });

  expect(await screen.findByText(shown)).toBeVisible();
  expect(screen.queryByRole('button', { name: /^Roll/ })).not.toBeInTheDocument();
  expect(screen.queryAllByText(/\+2$/)).toHaveLength(1);
});

it('never rolls a resource', async () => {
  renderRollCard('resource', 2);

  expect(await screen.findByText('2')).toBeVisible();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});

function renderField(field: Partial<SheetField>, character: Partial<WidgetProps['character']> = {}) {
  const draft = { systemId: 'x', values: { mastery: 2 }, choices: {}, entries: [], ...character };
  const stats = { values: { ...draft.values, ...draft.play?.overrides }, texts: { rank: { en: 'Adept' } } };
  const props = {
    field: { id: 'mastery', widget: 'number', bind: 'values.mastery', ...field },
    label: 'Mastery',
    character: draft,
    pack: { entries: [] },
    data: { stats, rolls: [], hasFailed: false },
    source: { character: draft, stats },
    localize: (text: { en: string }) => text.en,
  } as unknown as WidgetProps;
  render(
    <Providers>
      <SheetPlayProvider value={editable}>
        <StatWidget {...props} />
      </SheetPlayProvider>
    </Providers>,
  );
}

it.each<[string, Partial<SheetField>, number, string]>([
  ['a sign when the plugin asks for one', { signed: true }, 2, '+2'],
  ['a sign for nothing', { signed: true }, 0, '+0'],
  ['the sign of a negative number', { signed: true }, -1, '−1'],
  ['no sign without it', {}, 2, '2'],
  ['no sign when the plugin refuses it', { signed: false }, 2, '2'],
])('shows a number with %s', async (_, field, mastery, shown) => {
  renderField(field, { values: { mastery } });

  expect(await screen.findByText(shown)).toBeVisible();
});

it('keeps the sign of a number changed by hand and offers the plain number to change', async () => {
  const user = userEvent.setup();
  renderField({ signed: true, edit: 'override' }, { play: { overrides: { mastery: 4 } } });

  expect(await screen.findByText('+4')).toBeVisible();
  expect(screen.getByText('Changed by hand')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Change Mastery' }));
  expect(await screen.findByRole('spinbutton', { name: 'Mastery' })).toHaveValue('4');
});

it('leaves a text as it is, and a missing number too', async () => {
  renderField({ signed: true, bind: 'texts.rank' });
  renderField({ signed: true, bind: 'values.unknown' });

  expect(await screen.findByText('Adept')).toBeVisible();
  expect(await screen.findByText('—')).toBeVisible();
});
