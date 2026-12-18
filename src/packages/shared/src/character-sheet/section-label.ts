import { createContext, useContext } from 'react';

const SectionLabelContext = createContext<string | null>(null);

export const SectionLabelProvider = SectionLabelContext.Provider;

export function useIsSectionLabel(label: string): boolean {
  return useContext(SectionLabelContext) === label;
}
