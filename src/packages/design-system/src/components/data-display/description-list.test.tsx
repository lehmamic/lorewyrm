import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '../../test/axe';
import { DescriptionDetails, DescriptionItem, DescriptionList, DescriptionTerm } from './description-list';
import { DescriptionListLayout } from './description-list-layout';

describe('DescriptionList', () => {
  it.each([
    DescriptionListLayout.Grid,
    DescriptionListLayout.Inline,
    DescriptionListLayout.Rows,
    DescriptionListLayout.Beside,
  ])('renders terms and details (%s)', async (layout) => {
    const { container } = render(
      <DescriptionList layout={layout}>
        <DescriptionItem>
          <DescriptionTerm>Armor Class</DescriptionTerm>
          <DescriptionDetails>15</DescriptionDetails>
        </DescriptionItem>
        <DescriptionItem>
          <DescriptionTerm>Speed</DescriptionTerm>
          <DescriptionDetails>30 ft.</DescriptionDetails>
        </DescriptionItem>
      </DescriptionList>,
    );

    expect(screen.getByText('Armor Class').tagName).toBe('DT');
    expect(screen.getByText('15').tagName).toBe('DD');
    await expectNoAxeViolations(container);
  });
});
