import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Separator } from './separator';

describe('Separator', () => {
  it('is decorative by default', () => {
    const { container } = render(<Separator />);

    expect(screen.queryByRole('separator')).not.toBeInTheDocument();
    expect(container.firstChild).toHaveAttribute('data-orientation', 'horizontal');
  });

  it('exposes a separator role when not decorative', async () => {
    const { container } = render(<Separator decorative={false} orientation="vertical" />);

    expect(screen.getByRole('separator')).toHaveAttribute('aria-orientation', 'vertical');
    await expectNoAxeViolations(container);
  });
});
