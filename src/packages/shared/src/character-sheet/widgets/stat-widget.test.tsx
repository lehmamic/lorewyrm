import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import type { SheetField } from '@lorewyrm/plugin-api';

import { Providers } from '../../test/render-app';
import { type SheetPlay, SheetPlayProvider } from '../sheet-play';
import { StatWidget } from './stat-widget';
import type { WidgetProps } from './widget-props';

const frozen: SheetPlay = { isFrozen: true, change: vi.fn(), changeWithUndo: vi.fn() };
const editable: SheetPlay = { ...frozen, isFrozen: false };

async function renderCard(edit: SheetField['edit'], play: SheetPlay | null): Promise<string> {
  const character = { systemId: 'x', values: { ward: 120 }, choices: {}, entries: [] };
  const field: SheetField = { id: 'ward', widget: 'number', bind: 'values.ward', edit };
  const props = {
    field,
    label: 'Ward',
    character,
    pack: { entries: [] },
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
