import { createContext, useContext } from 'react';

import type { PaperFormat } from '@lorewyrm/design-system';

export const PrintFormatContext = createContext<PaperFormat | null>(null);

export function usePrintFormat(): PaperFormat {
  const format = useContext(PrintFormatContext);

  if (!format) {
    throw new Error('usePrintFormat must be used inside a PrintLayout');
  }

  return format;
}
