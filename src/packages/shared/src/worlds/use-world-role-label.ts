import { useLingui } from '@lingui/react/macro';
import { useCallback } from 'react';

export const WorldRole = {
  Owner: 'OWNER' as WorldRole,
  Contributor: 'CONTRIBUTOR' as WorldRole,
};
export type WorldRole = 'OWNER' | 'CONTRIBUTOR';

export function useWorldRoleLabel() {
  const { t } = useLingui();

  return useCallback((role: string) => (role === WorldRole.Owner ? t`Owner` : t`Contributor`), [t]);
}
