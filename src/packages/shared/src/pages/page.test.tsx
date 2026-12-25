import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';

import { Page } from './page';

it('keeps the input below the head when a cover is set and removed', async () => {
  const page = (coverUrl: string | null) => (
    <Page title="Aria Thorn" actions={<button type="button">Edit</button>} coverUrl={coverUrl}>
      <input aria-label="Notes" />
    </Page>
  );
  const { rerender } = render(page(null));
  await userEvent.type(screen.getByRole('textbox', { name: 'Notes' }), 'Owes the smith');

  rerender(page('/images/cover'));
  expect(screen.getByRole('textbox', { name: 'Notes' })).toHaveValue('Owes the smith');

  rerender(page(null));
  expect(screen.getByRole('textbox', { name: 'Notes' })).toHaveValue('Owes the smith');
});
