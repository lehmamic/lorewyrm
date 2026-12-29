import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Providers } from '../test/render-app';
import { NpcPicker } from './npc-picker';

describe('NpcPicker', () => {
  it('finds an NPC by the name in another language and shows that of the user', async () => {
    const onPick = vi.fn();
    render(
      <Providers>
        <NpcPicker
          npcs={[{ id: 'keeper', name: 'Die Zöllnerin', role: null, searchTexts: ['The toll keeper'] }]}
          onPick={onPick}
        />
      </Providers>,
    );
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Add an NPC' }));
    await user.keyboard('keeper');
    await user.click(await screen.findByRole('option', { name: /Die Zöllnerin/ }));

    expect(onPick).toHaveBeenCalledWith('keeper');
  });
});
