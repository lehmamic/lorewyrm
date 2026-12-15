import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { ContextBar, ContextBarActions, ContextBarContent, ContextBarLabel } from './context-bar';

function Example() {
  return (
    <ContextBar label="World context">
      <ContextBarLabel>World</ContextBarLabel>
      <ContextBarContent>No world yet</ContextBarContent>
      <ContextBarActions>
        <button type="button">Edit</button>
      </ContextBarActions>
    </ContextBar>
  );
}

describe('ContextBar', () => {
  it('is a labelled region with label, content and actions', () => {
    render(<Example />);

    const region = screen.getByRole('region', { name: 'World context' });
    expect(region).toHaveTextContent('World');
    expect(region).toHaveTextContent('No world yet');
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    const { container } = render(<Example />);

    await expectNoAxeViolations(container);
  });
});
