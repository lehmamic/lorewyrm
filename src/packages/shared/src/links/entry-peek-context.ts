import { createContext, useContext } from 'react';

import type { BookScope } from '../compendium/book-scope';
import type { RuleEntries } from '../rule-engine/rule-entries/create-rule-entries';
import type { LinkScopeKind } from './can-link';
import type { EntryRef } from './entry-ref';
import type { LinkIndex } from './link-index';

export type DetailsScope = {
  campaignId: string | null;
  books: BookScope;
  ruleEntries: RuleEntries | null;
  linkIndex: LinkIndex | null;
  linkScope: LinkScopeKind;
};

export type PeekOptions = { keepsFocus?: boolean; scope?: DetailsScope };

export type EntryPeek = { open: (reference: EntryRef, options?: PeekOptions) => void };

export const EntryPeekContext = createContext<EntryPeek | null>(null);

export function useEntryPeek(): EntryPeek | null {
  return useContext(EntryPeekContext);
}
