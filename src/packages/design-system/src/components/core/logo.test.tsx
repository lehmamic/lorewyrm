import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Logo } from './logo';
import { logoMarkPath, logoMarkSmallPath } from './logo-paths';
import { LogoSize } from './logo-size';
import { LogoVariant } from './logo-variant';

describe('Logo', () => {
  it('is an image named by its label', async () => {
    const { container } = render(<Logo label="Lorewyrm" />);

    expect(screen.getByRole('img', { name: 'Lorewyrm' })).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('draws the wordmark next to the mark in the full variant', () => {
    const { container } = render(<Logo label="Lorewyrm" variant={LogoVariant.Full} />);

    expect(container.querySelectorAll('path')).toHaveLength(3);
  });

  it('draws only the mark in the mark variant', () => {
    const { container } = render(<Logo label="Lorewyrm" variant={LogoVariant.Mark} />);

    expect(container.querySelectorAll('path')).toHaveLength(1);
    expect(container.querySelector('path')).toHaveAttribute('d', logoMarkPath);
  });

  it('uses the simplified mark at the small size', () => {
    const { container } = render(<Logo label="Lorewyrm" variant={LogoVariant.Mark} size={LogoSize.Small} />);

    expect(container.querySelector('path')).toHaveAttribute('d', logoMarkSmallPath);
  });

  it('is decorative without a label', () => {
    const { container } = render(<Logo variant={LogoVariant.Tile} />);

    expect(container.firstChild).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('hides the inner svg of the tile from assistive technology', async () => {
    const { container } = render(<Logo label="Lorewyrm" variant={LogoVariant.Tile} />);

    expect(screen.getByRole('img', { name: 'Lorewyrm' }).tagName).toBe('SPAN');
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    await expectNoAxeViolations(container);
  });
});
