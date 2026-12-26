import { createContext, type RefObject, useContext } from 'react';

import type { DetailGroup } from '../details/detail-groups';
import type { ShownDetails } from './sheet-content';

export type BlockedReason = 'openWorkflow' | 'migration' | 'former';

export type DetailDraft = { base: string; text: string };

export type DetailEditor = {
  aliases: readonly string[];
  drafts: ReadonlyMap<string, DetailDraft>;
  saving: ReadonlySet<string>;
  focusing: string | null;
  edit: (fieldId: string, value: string) => void;
  changeDraft: (fieldId: string, text: string) => void;
  cancel: (fieldId: string) => void;
  save: (fieldId: string, name: string) => void;
  focusTaken: () => void;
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
