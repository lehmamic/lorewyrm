import type { ReactNode } from 'react';

import { DescriptionDetails, DescriptionItem, DescriptionList, DescriptionTerm } from '@lorewyrm/design-system';

import { PluginText } from '../links/plugin-text';

export type EntryFactsProps = {
  facts: readonly { label: string; value: ReactNode; isTermList?: boolean; language?: string }[];
  language?: string;
  // Links the names in every fact, not only in a list of terms
  isLinked?: boolean;
};

export function EntryFacts({ facts, language, isLinked = false }: EntryFactsProps) {
  if (facts.length === 0) {
    return null;
  }

  return (
    <DescriptionList>
      {facts.map((fact) => (
        <DescriptionItem key={fact.label}>
          <DescriptionTerm>{fact.label}</DescriptionTerm>
          <DescriptionDetails>
            {(isLinked || fact.isTermList) && typeof fact.value === 'string' ? (
              <PluginText isTermList={fact.isTermList} language={fact.language ?? language}>
                {fact.value}
              </PluginText>
            ) : (
              fact.value
            )}
          </DescriptionDetails>
        </DescriptionItem>
      ))}
    </DescriptionList>
  );
}
