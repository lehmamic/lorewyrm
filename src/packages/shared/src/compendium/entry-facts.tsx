import { DescriptionDetails, DescriptionItem, DescriptionList, DescriptionTerm } from '@lorewyrm/design-system';

import type { EntryFact } from './entry-fact';

export function EntryFacts({ facts }: { facts: readonly EntryFact[] }) {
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
