import { useLingui } from '@lingui/react/macro';

import type { RuleSystemOption } from './rule-system-option';

export function useStartLevelHint(system: RuleSystemOption | undefined, startLevel: number | null): string | undefined {
  const { t } = useLingui();
  const { maxStartLevel } = system ?? {};

  if (maxStartLevel === undefined || startLevel === null || startLevel <= 1) {
    return undefined;
  }
  if (maxStartLevel <= 1) {
    return t`This rule system does not guide through the level-ups. A new character begins on this level at once.`;
  }
  return startLevel > maxStartLevel
    ? t`The creation of a character goes up to level ${maxStartLevel}. The level-ups after it start on the character page.`
    : t`The creation of a character goes through every level-up to this level.`;
}
