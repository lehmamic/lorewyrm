import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Cover } from './cover';
import { CoverColor } from './cover-color';
import { CoverSize } from './cover-size';

describe('Cover', () => {
  it('shows the colour gradient without an image', () => {
    const { container } = render(<Cover color={CoverColor.Teal} />);

    expect(container.querySelector('[data-color="teal"]')).toBeInTheDocument();
    expect(container.querySelector('img')).not.toBeInTheDocument();
  });

  it('shows the image as a decorative background and the overlay content', () => {
    const { container } = render(
      <Cover color={CoverColor.Rose} imageUrl="/images/1" size={CoverSize.Banner}>
        <h2>Aerthos</h2>
      </Cover>,
    );

    expect(container.querySelector('img')).toHaveAttribute('alt', '');
    expect(screen.getByRole('heading', { name: 'Aerthos' })).toBeInTheDocument();
  });

  it('keeps the content when it asks for a stronger scrim', () => {
    render(
      <Cover color={CoverColor.Slate} imageUrl="/images/1" size={CoverSize.Banner} hasStrongScrim>
        <h2>Aria</h2>
      </Cover>,
    );

    expect(screen.getByRole('heading', { name: 'Aria' })).toBeInTheDocument();
  });

  it('never shows an image as a dot', () => {
    const { container } = render(<Cover color={CoverColor.Sky} imageUrl="/images/1" size={CoverSize.Dot} />);

    expect(container.querySelector('img')).not.toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    const { container } = render(
      <>
        <Cover color={CoverColor.Indigo} imageUrl="/images/1">
          <span>Card</span>
        </Cover>
        <Cover color={CoverColor.Amber} size={CoverSize.Dot} />
      </>,
    );

    await expectNoAxeViolations(container);
  });
});
