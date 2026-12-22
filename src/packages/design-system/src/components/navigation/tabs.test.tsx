import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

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

  describe('when the tabs do not fit', () => {
    afterEach(() => vi.restoreAllMocks());

    it('marks the hidden edge and brings the active tab into view', async () => {
      vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockReturnValue(500);
      vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(200);
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
        const isSpells = this.textContent === 'Spells' && this.role === 'tab';
        return isSpells ? new DOMRect(400, 0, 100, 30) : new DOMRect(0, 0, 200, 30);
      });
      render(<Example />);
      const list = screen.getByRole('tablist');

      expect(list).toHaveAttribute('data-more-end');
      expect(list).not.toHaveAttribute('data-more-start');

      await userEvent.click(screen.getByRole('tab', { name: 'Spells' }));

      await waitFor(() => expect(list.scrollLeft).toBe(350));
      expect(list).toHaveAttribute('data-more-start');
    });
  });

  it('has no axe violations', async () => {
    const { container } = render(<Example />);

    await expectNoAxeViolations(container);
  });
});
