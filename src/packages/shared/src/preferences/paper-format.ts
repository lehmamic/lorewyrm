import { PaperFormat } from '@lorewyrm/design-system';

import { useUserPreferences } from './user-preferences-context';

export function isPaperFormat(value: string | null | undefined): value is PaperFormat {
  return Object.values(PaperFormat).some((format) => format === value);
}

export function usePreferredPaperFormat(): PaperFormat {
  return useUserPreferences().paperFormat ?? PaperFormat.A4;
}
