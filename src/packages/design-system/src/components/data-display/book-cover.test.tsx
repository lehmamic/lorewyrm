import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { BookCover } from './book-cover';
import { BookCoverSize } from './book-cover-size';
import { CoverColor } from './cover-color';

const title = 'The Tide Atlas';

describe('BookCover', () => {
  it('shows the picture instead of the title', () => {
    const { container } = render(<BookCover title={title} color={CoverColor.Teal} imageUrl="/images/1" />);

    expect(container.querySelector('img')).toHaveAttribute('src', '/images/1');
    expect(container.querySelector('img')).toHaveAttribute('loading', 'lazy');
    expect(screen.queryByText(title)).not.toBeInTheDocument();
  });

  it('sets the title on the color without a picture', () => {
    const { container } = render(<BookCover title={title} color={CoverColor.Teal} />);

    expect(screen.getByText(title)).toBeInTheDocument();
    expect(container.querySelector('[data-color="teal"]')).toBeInTheDocument();
    expect(container.querySelector('img')).not.toBeInTheDocument();
  });

  it('shows an icon as a thumbnail without a picture', () => {
    const { container } = render(<BookCover title={title} color={CoverColor.Sky} size={BookCoverSize.Thumbnail} />);

    expect(container.querySelector('svg')).toBeInTheDocument();
    expect(screen.queryByText(title)).not.toBeInTheDocument();
  });

  it('falls back to the title when the picture cannot be loaded, and tries the next one', () => {
    const { container, rerender } = render(<BookCover title={title} color={CoverColor.Rose} imageUrl="/images/1" />);

    fireEvent.error(container.querySelector('img')!);
    expect(screen.getByText(title)).toBeInTheDocument();
    expect(container.querySelector('img')).not.toBeInTheDocument();

    rerender(<BookCover title={title} color={CoverColor.Rose} imageUrl="/images/2" />);
    expect(container.querySelector('img')).toHaveAttribute('src', '/images/2');
  });

  it('leaves its name to the text beside it and has no axe violations', async () => {
    const { container } = render(
      <a href="/book">
        <BookCover title={title} color={CoverColor.Amber} />
        Atlas
      </a>,
    );

    expect(screen.getByRole('link', { name: 'Atlas' })).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });
});
