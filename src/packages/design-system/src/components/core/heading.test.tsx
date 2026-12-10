import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Heading } from './heading';
import { HeadingSize } from './heading-size';

describe('Heading', () => {
  it('renders the requested level', () => {
    render(<Heading level={1}>Campaigns</Heading>);

    expect(screen.getByRole('heading', { level: 1, name: 'Campaigns' })).toBeInTheDocument();
  });

  it('defaults to level 2 and allows an independent size', async () => {
    const { container } = render(
      <>
        <Heading level={1}>Page</Heading>
        <Heading size={HeadingSize.Small}>Section</Heading>
      </>,
    );

    expect(screen.getByRole('heading', { level: 2, name: 'Section' })).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });
});
