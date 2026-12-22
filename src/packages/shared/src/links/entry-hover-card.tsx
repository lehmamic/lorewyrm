import { useLingui } from '@lingui/react/macro';
import type { ReactElement } from 'react';

import { Badge, HoverCard, HoverCardContent, HoverCardTrigger, Spinner, Text } from '@lorewyrm/design-system';

import { QueryBoundary } from '../relay/query-boundary';
import { EntrySummary } from './entry-summary';
import { SummaryHead, SummaryName, SummaryRoot } from './entry-summary.styled';
import type { LinkTarget } from './link-target';
import { TargetIcon } from './target-icon';
import { useTargetKindLabel } from './use-target-kind-label';

const openDelay = 220;

export type EntryHoverCardProps = {
  target: LinkTarget;
  campaignId: string | null;
  children: ReactElement;
};

export function EntryHoverCard({ target, campaignId, children }: EntryHoverCardProps) {
  const { t } = useLingui();
  const kindLabel = useTargetKindLabel();

  return (
    <HoverCard openDelay={openDelay}>
      <HoverCardTrigger asChild>{children}</HoverCardTrigger>
      <HoverCardContent>
        <SummaryRoot>
          <SummaryHead>
            <SummaryName>{target.name}</SummaryName>
            <Badge icon={<TargetIcon target={target} />}>{kindLabel(target)}</Badge>
          </SummaryHead>
          <QueryBoundary
            fallback={<Spinner label={t`Loading`} />}
            errorFallback={<Text>{t`This could not be loaded`}</Text>}
          >
            <EntrySummary target={target} campaignId={campaignId} />
          </QueryBoundary>
        </SummaryRoot>
      </HoverCardContent>
    </HoverCard>
  );
}
