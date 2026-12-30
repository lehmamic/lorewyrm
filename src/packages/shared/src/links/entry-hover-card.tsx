import { useLingui } from '@lingui/react/macro';
import type { ReactElement } from 'react';

import { Badge, HoverCard, HoverCardContent, HoverCardTrigger, Spinner, Text } from '@lorewyrm/design-system';

import { QueryBoundary } from '../relay/query-boundary';
import { EntrySummary } from './entry-summary';
import { SummaryHead, SummaryName, SummaryRoot } from './entry-summary.styled';
import type { LinkTarget } from './link-target';
import { LinkedEntriesContext } from './linked-entries';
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
  const head = (
    <SummaryHead>
      <SummaryName>{target.name}</SummaryName>
      <Badge icon={<TargetIcon target={target} />}>{kindLabel(target)}</Badge>
    </SummaryHead>
  );

  return (
    <HoverCard openDelay={openDelay}>
      <HoverCardTrigger
        asChild
        onFocus={(event) => {
          // Why: a tap and a click focus too, and would leave a card behind.
          if (!event.target.matches(':focus-visible')) {
            event.preventDefault();
          }
        }}
      >
        {children}
      </HoverCardTrigger>
      <HoverCardContent>
        <LinkedEntriesContext value={null}>
          <QueryBoundary
            fallback={
              <SummaryRoot>
                {head}
                <Spinner label={t`Loading`} />
              </SummaryRoot>
            }
            errorFallback={
              <SummaryRoot>
                {head}
                <Text>{t`This could not be loaded`}</Text>
              </SummaryRoot>
            }
          >
            <EntrySummary target={target} campaignId={campaignId} head={head} />
          </QueryBoundary>
        </LinkedEntriesContext>
      </HoverCardContent>
    </HoverCard>
  );
}
