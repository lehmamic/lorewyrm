import type { ReactNode } from 'react';

import { DescriptionDetails, DescriptionItem, DescriptionList, DescriptionTerm } from '@lorewyrm/design-system';

export function Facts({ facts }: { facts: ReadonlyArray<{ term: string; details: ReactNode }> }) {
  return (
    <DescriptionList>
      {facts.map(({ term, details }) => (
        <DescriptionItem key={term}>
          <DescriptionTerm>{term}</DescriptionTerm>
          <DescriptionDetails>{details}</DescriptionDetails>
        </DescriptionItem>
      ))}
    </DescriptionList>
  );
}
