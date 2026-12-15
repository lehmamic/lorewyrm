import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from './accordion';

function Example() {
  return (
    <Accordion type="single" collapsible>
      <AccordionItem value="rules">
        <AccordionTrigger>Rules</AccordionTrigger>
        <AccordionContent>Rule text</AccordionContent>
      </AccordionItem>
      <AccordionItem value="loot">
        <AccordionTrigger>Loot</AccordionTrigger>
        <AccordionContent>Loot text</AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

describe('Accordion', () => {
  it('opens and closes an item', async () => {
    render(<Example />);

    const trigger = screen.getByRole('button', { name: 'Rules' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    await userEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Rule text')).toBeVisible();

    await userEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('opens with the keyboard', async () => {
    render(<Example />);

    await userEvent.tab();
    await userEvent.keyboard('{Enter}');

    expect(screen.getByRole('button', { name: 'Rules' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('has no axe violations', async () => {
    const { container } = render(<Example />);

    await expectNoAxeViolations(container);
  });
});
