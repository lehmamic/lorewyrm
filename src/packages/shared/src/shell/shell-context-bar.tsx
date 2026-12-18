import { useLingui } from '@lingui/react/macro';

import { ContextBar, ContextBarContent, ContextBarLabel } from '@dm-tool/design-system';

import { QueryBoundary } from '../relay/query-boundary';
import { ContextKind } from '../routing/context-kind';
import { useActiveContext } from '../routing/use-active-context';
import { CampaignSwitcher } from './campaign-switcher';
import { WorldSwitcher } from './world-switcher';

export function ShellContextBar({ kind }: { kind: ContextKind }) {
  const { t } = useLingui();
  const isWorld = kind === ContextKind.World;
  const { campaignId, worldId } = useActiveContext();
  const empty = isWorld ? t`No world yet` : t`No campaign yet`;

  return (
    <ContextBar label={isWorld ? t`World context` : t`Campaign context`}>
      <ContextBarLabel>{isWorld ? t`World` : t`Campaign`}</ContextBarLabel>
      <ContextBarContent>
        <QueryBoundary fallback={null} errorFallback={empty}>
          {isWorld ? <WorldSwitcher activeId={worldId} /> : <CampaignSwitcher activeId={campaignId} />}
        </QueryBoundary>
      </ContextBarContent>
    </ContextBar>
  );
}
