import type { ReactNode } from 'react';

import { DescriptionDetails, DescriptionItem, DescriptionList, DescriptionTerm } from '@lorewyrm/design-system';

import { PluginText } from '../links/plugin-text';

export function EntryFacts({ facts }: { facts: readonly { label: string; value: ReactNode; isTermList?: boolean }[] }) {
  if (facts.length === 0) {
    return null;
  }

  return (
    <DescriptionList>
      {facts.map((fact) => (
        <DescriptionItem key={fact.label}>
          <DescriptionTerm>{fact.label}</DescriptionTerm>
          <DescriptionDetails>
            {fact.isTermList && typeof fact.value === 'string' ? (
              <PluginText isTermList>{fact.value}</PluginText>
            ) : (
              fact.value
            )}
          </DescriptionDetails>
        </DescriptionItem>
      ))}
    </DescriptionList>
  );
}
