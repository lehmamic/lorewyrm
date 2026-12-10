import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './tabs';
import { TabsVariant } from './tabs-variant';

function Example({ variant }: { variant?: TabsVariant }) {
  return (
    <Tabs defaultValue="monsters" variant={variant}>
      <TabsList aria-label="Compendium">
        <TabsTrigger value="monsters" count={12}>
          Monsters
        </TabsTrigger>
        <TabsTrigger value="spells">Spells</TabsTrigger>
      </TabsList>
      <TabsContent value="monsters">Monster list</TabsContent>
      <TabsContent value="spells">Spell list</TabsContent>
    </Tabs>
  );
}

describe('Tabs', () => {
  it('shows the default tab', () => {
    render(<Example />);

    expect(screen.getByRole('tab', { name: /Monsters/ })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Monster list');
  });

  it('switches tabs with the keyboard', async () => {
    render(<Example />);

    await userEvent.tab();
    await userEvent.keyboard('{ArrowRight}');

    expect(screen.getByRole('tab', { name: 'Spells' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Spell list');
  });

  it('switches tabs on click', async () => {
    render(<Example variant={TabsVariant.Underline} />);

    await userEvent.click(screen.getByRole('tab', { name: 'Spells' }));

    expect(screen.getByRole('tabpanel')).toHaveTextContent('Spell list');
  });

  it('has no axe violations', async () => {
    const { container } = render(<Example />);

    await expectNoAxeViolations(container);
  });
});
