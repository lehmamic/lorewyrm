import { createContext, type RefObject, useContext } from 'react';

import type { DetailGroup } from '../details/detail-groups';
import type { TextDrafts } from '../details/use-text-drafts';
import type { ShownDetails } from './sheet-content';

export type BlockedReason = 'openWorkflow' | 'migration' | 'former';

export type DetailEditor = Omit<TextDrafts, 'save'> & {
  aliases: readonly string[];
  save: (fieldId: string, name: string) => void;
  openGroup: (sectionId: string) => void;
  offerAliases: () => () => void;
};

export type DetailsEditing =
  | { kind: 'readOnly'; aliases: readonly string[] }
  | ({ kind: 'blocked'; reason: BlockedReason } & DetailEditor)
  | ({ kind: 'open' } & DetailEditor);

const DetailsEditingContext = createContext<DetailsEditing>({ kind: 'readOnly', aliases: [] });

export const DetailsEditingProvider = DetailsEditingContext.Provider;

export function useDetailsEditing(): DetailsEditing {
  return useContext(DetailsEditingContext);
}

export type SheetDetailGroups = {
  groups: ReadonlyMap<string, DetailGroup>;
  details: ShownDetails | undefined;
  pencils: ReadonlyMap<string, RefObject<HTMLSpanElement | null>>;
};

const SheetDetailGroupsContext = createContext<SheetDetailGroups>({
  groups: new Map(),
  details: undefined,
  pencils: new Map(),
});

export const SheetDetailGroupsProvider = SheetDetailGroupsContext.Provider;

export function useSheetDetailGroups(): SheetDetailGroups {
  return useContext(SheetDetailGroupsContext);
}
