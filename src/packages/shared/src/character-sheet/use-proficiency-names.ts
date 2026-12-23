import { useLingui } from '@lingui/react/macro';

import type { ProficiencyLevel } from '@lorewyrm/design-system';

export function useProficiencyNames(): Record<ProficiencyLevel, string> {
  const { t } = useLingui();

  return {
    none: t`not proficient`,
    half: t`half proficiency`,
    proficient: t`proficient`,
    expertise: t`expertise`,
  };
}
