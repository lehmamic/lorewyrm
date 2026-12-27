import { createContext, useContext } from 'react';

import type { SheetField } from '@lorewyrm/plugin-api';

import type { ChosenList } from '../../features/chosen-lists';
import type { SheetSectionLevel } from '../sheet-section';

export type SheetFeatures = {
  filter: string | null;
  onFilterChange: (filter: string | null) => void;
  isPrinting: boolean;
  level: SheetSectionLevel;
  lists: readonly ChosenList[];
  tableLists: readonly ChosenList[];
  looseInFields: ReadonlyMap<SheetField, readonly ChosenList[]>;
  entryFilter: string | null;
  onEntryFilterChange: (filter: string | null) => void;
  groupedKeys?: ReadonlySet<string>;
};

const SheetFeaturesContext = createContext<SheetFeatures>({
  filter: null,
  onFilterChange: () => undefined,
  isPrinting: false,
  level: 2,
  lists: [],
  tableLists: [],
  looseInFields: new Map(),
  entryFilter: null,
  onEntryFilterChange: () => undefined,
});

export const SheetFeaturesProvider = SheetFeaturesContext.Provider;

export function levelBelow(level: SheetSectionLevel) {
  return (level + 1) as 3 | 4 | 5 | 6;
}

export function useSheetFeatures(): SheetFeatures {
  return useContext(SheetFeaturesContext);
}
