import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { Skeleton } from './skeleton';
import { SkeletonShape } from './skeleton-shape';

describe('Skeleton', () => {
  it('is hidden from assistive technology', async () => {
    const { container } = render(
      <>
        <Skeleton shape={SkeletonShape.Text} width="60%" />
        <Skeleton shape={SkeletonShape.Circle} width="var(--space-8)" />
      </>,
    );

    expect(container.firstChild).toHaveAttribute('aria-hidden', 'true');
    await expectNoAxeViolations(container);
  });
});
