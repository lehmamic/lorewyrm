import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { ContentArea } from './content-area';
import { ContentWidth } from './content-width';

describe('ContentArea', () => {
  it('fills the main area unless a page asks for the width of a form', () => {
    render(
      <>
        <ContentArea>List</ContentArea>
        <ContentArea width={ContentWidth.Form}>Settings</ContentArea>
      </>,
    );

    expect(screen.getByText('List')).toHaveAttribute('data-width', 'full');
    expect(screen.getByText('Settings')).toHaveAttribute('data-width', 'form');
  });

  it('has no axe violations', async () => {
    const { container } = render(<ContentArea>List</ContentArea>);

    await expectNoAxeViolations(container);
  });
});
