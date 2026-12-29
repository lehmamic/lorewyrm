import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';

import { Providers } from '../test/render-app';
import { ChosenPicks } from './chosen-picks';

it('shows of a fixed option the summary, else the description, and both on demand', async () => {
  const user = userEvent.setup();
  render(
    <Providers>
      <ChosenPicks
        options={[
          { id: 'both', label: 'Both', summary: 'In short.', description: 'At length.' },
          { id: 'summary', label: 'Summary only', summary: 'Only short.', description: null },
          { id: 'description', label: 'Description only', summary: null, description: 'Only long.' },
        ]}
        entries={[]}
      />
    </Providers>,
  );
  const [both, summary, description] = await screen.findAllByRole('listitem');

  expect(within(both!).getByText('In short.')).toBeInTheDocument();
  expect(within(both!).queryByText('At length.')).not.toBeInTheDocument();
  await user.click(within(both!).getByRole('button', { name: 'Show more' }));
  expect(within(both!).getByText('At length.')).toBeInTheDocument();

  expect(within(summary!).getByText('Only short.')).toBeInTheDocument();
  expect(within(summary!).queryByRole('button')).not.toBeInTheDocument();
  expect(within(description!).getByText('Only long.')).toBeInTheDocument();
  expect(within(description!).queryByRole('button')).not.toBeInTheDocument();
});

it('shows the text of a chosen entry below its name, and only the name without one', async () => {
  render(
    <Providers>
      <ChosenPicks
        options={[]}
        entries={[
          { id: 'x:tool:rope', key: 'x#tools', name: 'Rope', description: 'Holds two people.' },
          { id: 'x:tool:pole', key: 'x#tools', name: 'Pole', description: null },
        ]}
      />
    </Providers>,
  );
  const [rope, pole] = await screen.findAllByRole('listitem');

  expect(rope).toHaveTextContent('RopeHolds two people.');
  expect(pole).toHaveTextContent(/^Pole$/);
});
