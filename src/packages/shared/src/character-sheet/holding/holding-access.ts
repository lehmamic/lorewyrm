import { createContext, type ReactNode, useContext } from 'react';

import type { SheetSectionLevel } from '../sheet-section';

export type HoldingAccess = {
  mayCall: boolean;
  // The holdings of other characters come from the server, so a sheet without one shows none.
  partners: ((level: SheetSectionLevel) => ReactNode) | null;
};

// Without a campaign whoever plays the character calls its turns.
const HoldingAccessContext = createContext<HoldingAccess>({ mayCall: true, partners: null });

export const HoldingAccessProvider = HoldingAccessContext.Provider;

export const useHoldingAccess = () => useContext(HoldingAccessContext);
