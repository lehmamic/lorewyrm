import { useLingui } from '@lingui/react/macro';

import { ContextBar, ContextBarContent, ContextBarLabel } from '@dm-tool/design-system';

import { ContextKind } from '../routing/context-kind';

export function ShellContextBar({ kind }: { kind: ContextKind }) {
  const { t } = useLingui();
  const isWorld = kind === ContextKind.World;

  return (
    <ContextBar label={isWorld ? t`World context` : t`Campaign context`}>
      <ContextBarLabel>{isWorld ? t`World` : t`Campaign`}</ContextBarLabel>
      <ContextBarContent>{isWorld ? t`No world yet` : t`No campaign yet`}</ContextBarContent>
    </ContextBar>
  );
}
