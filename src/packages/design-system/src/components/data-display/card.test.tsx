import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from './card';
import { CardVariant } from './card-variant';

describe('Card', () => {
  it('renders its parts', async () => {
    const { container } = render(
      <Card>
        <CardHeader>
          <CardTitle>Lost Mine</CardTitle>
          <CardDescription>Session 4</CardDescription>
        </CardHeader>
        <CardContent>Body</CardContent>
        <CardFooter>Footer</CardFooter>
      </Card>,
    );

    expect(screen.getByRole('heading', { name: 'Lost Mine' })).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('renders as a link with asChild', () => {
    render(
      <Card asChild variant={CardVariant.Interactive}>
        <a href="/campaigns/1">Open</a>
      </Card>,
    );

    expect(screen.getByRole('link', { name: 'Open' })).toHaveAttribute('href', '/campaigns/1');
  });
});
