import { render, screen } from '@testing-library/react';
import { Star } from 'lucide-react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Badge } from './badge';
import { BadgeVariant } from './badge-variant';
import { Tone } from './tone';

describe('Badge', () => {
  it('renders its content', () => {
    render(<Badge tone={Tone.Success}>Canon</Badge>);

    expect(screen.getByText('Canon')).toBeInTheDocument();
  });

  it('has no axe violations in every variant', async () => {
    const { container } = render(
      <>
        <Badge>Draft</Badge>
        <Badge tone={Tone.Accent} variant={BadgeVariant.Outline} icon={<Star aria-hidden />}>
          Featured
        </Badge>
        <Badge tone={Tone.Brand} variant={BadgeVariant.Solid}>
          New
        </Badge>
      </>,
    );

    await expectNoAxeViolations(container);
  });
});
