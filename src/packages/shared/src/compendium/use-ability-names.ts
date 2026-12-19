import { useLingui } from '@lingui/react/macro';

export function useAbilityNames(): Record<string, string> {
  const { t } = useLingui();

  return {
    str: t`Str`,
    dex: t`Dex`,
    con: t`Con`,
    int: t`Int`,
    wis: t`Wis`,
    cha: t`Cha`,
  };
}
