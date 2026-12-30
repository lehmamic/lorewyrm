import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';

import type { Entry, LocalizedText, PluginPack } from '@lorewyrm/plugin-api';

import { Providers } from '../../test/render-app';
import { AddEquipment } from './inventory-adding';
import type { WidgetProps } from './widget-props';

it('does not build the open list again when the sheet renders, and adds with the newest callback', async () => {
  const user = userEvent.setup();
  const oar = { id: 'dnd-2024:item:reed-oar', type: 'item', name: { en: 'Reed Oar' }, tags: [], data: {} } as Entry;
  const localize = vi.fn((text: LocalizedText) => text.en);
  const props = {
    field: { from: { types: ['item'] } } as WidgetProps['field'],
    pack: { entries: [oar] } as unknown as PluginPack,
    localize,
  };
  const [first, newest] = [vi.fn(), vi.fn()];
  function Sheet() {
    const [isChanged, setIsChanged] = useState(false);
    return (
      <>
        <button onClick={() => setIsChanged(true)}>Change the sheet</button>
        <AddEquipment {...props} onAdd={isChanged ? newest : first} />
      </>
    );
  }
  render(<Sheet />, { wrapper: Providers });

  await user.click(await screen.findByRole('button', { name: 'Add an item' }));
  const option = await screen.findByRole('option', { name: /Reed Oar/ });
  localize.mockClear();
  fireEvent.click(screen.getByText('Change the sheet'));
  expect(localize).not.toHaveBeenCalled();

  await user.click(option);
  expect(newest).toHaveBeenCalledExactlyOnceWith(oar.id);
  expect(first).not.toHaveBeenCalled();
});
