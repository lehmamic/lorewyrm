import type { ReactNode } from 'react';

import { DescriptionDetails, DescriptionItem, DescriptionList, DescriptionTerm } from '@lorewyrm/design-system';

export function EntryFacts({ facts }: { facts: readonly { label: string; value: ReactNode }[] }) {
  if (facts.length === 0) {
    return null;
  }

  return (
    <DescriptionList>
      {facts.map((fact) => (
        <DescriptionItem key={fact.label}>
          <DescriptionTerm>{fact.label}</DescriptionTerm>
          <DescriptionDetails>{fact.value}</DescriptionDetails>
        </DescriptionItem>
      ))}
    </DescriptionList>
  );
}
