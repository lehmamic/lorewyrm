import { useLingui } from '@lingui/react/macro';
import { useMemo } from 'react';

import { type ColorSwatchOption, CoverColor } from '@lorewyrm/design-system';

export function useColorOptions(): ColorSwatchOption[] {
  const { t } = useLingui();

  return useMemo(
    () => [
      { value: CoverColor.Slate, label: t`Slate` },
      { value: CoverColor.Red, label: t`Red` },
      { value: CoverColor.Amber, label: t`Amber` },
      { value: CoverColor.Emerald, label: t`Emerald` },
      { value: CoverColor.Teal, label: t`Teal` },
      { value: CoverColor.Sky, label: t`Sky` },
      { value: CoverColor.Indigo, label: t`Indigo` },
      { value: CoverColor.Violet, label: t`Violet` },
      { value: CoverColor.Rose, label: t`Rose` },
    ],
    [t],
  );
}
