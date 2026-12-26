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
  looseInFields: ReadonlyMap<SheetField, readonly ChosenList[]>;
};

const SheetFeaturesContext = createContext<SheetFeatures>({
  filter: null,
  onFilterChange: () => undefined,
  isPrinting: false,
  level: 2,
  lists: [],
  looseInFields: new Map(),
});

export const SheetFeaturesProvider = SheetFeaturesContext.Provider;

export function useSheetFeatures(): SheetFeatures {
  return useContext(SheetFeaturesContext);
}
