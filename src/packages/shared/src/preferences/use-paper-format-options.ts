import { useLingui } from '@lingui/react/macro';
import { useMemo } from 'react';

import { PaperFormat } from '@lorewyrm/design-system';

export function usePaperFormatOptions(): Array<{ value: PaperFormat; label: string }> {
  const { t } = useLingui();

  return useMemo(
    () => [
      { value: PaperFormat.A4, label: t`A4` },
      { value: PaperFormat.Letter, label: t`Letter` },
    ],
    [t],
  );
}
