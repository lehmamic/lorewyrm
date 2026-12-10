import { render, screen } from '@testing-library/react';
import { Sparkles } from 'lucide-react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { IconTile } from './icon-tile';
import { Tone } from './tone';

describe('IconTile', () => {
  it('is decorative without a label', () => {
    const { container } = render(<IconTile icon={<Sparkles />} tone={Tone.Spell} />);

    expect(container.firstChild).toHaveAttribute('aria-hidden', 'true');
  });

  it('is an image with a label', async () => {
    const { container } = render(<IconTile icon={<Sparkles />} tone={Tone.Spell} label="Spell" />);

    expect(screen.getByRole('img', { name: 'Spell' })).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });
});
