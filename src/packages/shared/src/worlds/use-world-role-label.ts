import { useLingui } from '@lingui/react/macro';
import { useCallback } from 'react';

export const WorldRole = {
  Owner: 'OWNER' as WorldRole,
  Contributor: 'CONTRIBUTOR' as WorldRole,
  Reader: 'READER' as WorldRole,
};
export type WorldRole = 'OWNER' | 'CONTRIBUTOR' | 'READER';

export function useWorldRoleLabel() {
  const { t } = useLingui();

  return useCallback(
    (role: string) => {
      switch (role) {
        case WorldRole.Owner:
          return t`Owner`;
        case WorldRole.Reader:
          return t`Reader`;
        default:
          return t`Contributor`;
      }
    },
    [t],
  );
}
