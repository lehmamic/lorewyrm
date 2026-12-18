import { createContext, useContext } from 'react';

import type { RuleEntries } from './create-rule-entries';

export const RuleEntriesContext = createContext<RuleEntries | null>(null);

export function useRuleEntries(): RuleEntries | null {
  return useContext(RuleEntriesContext);
}
