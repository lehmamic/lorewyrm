import { createContext, useContext } from 'react';

import type { RuleEntries } from '../rule-engine/rule-entries/create-rule-entries';
import type { EntryRef } from './entry-ref';

export type DetailsScope = { campaignId: string | null; includeOwnBooks: boolean; ruleEntries: RuleEntries | null };

export type PeekOptions = { keepsFocus?: boolean; scope?: DetailsScope };

export type EntryPeek = { open: (reference: EntryRef, options?: PeekOptions) => void };

export const EntryPeekContext = createContext<EntryPeek | null>(null);

export function useEntryPeek(): EntryPeek | null {
  return useContext(EntryPeekContext);
}
