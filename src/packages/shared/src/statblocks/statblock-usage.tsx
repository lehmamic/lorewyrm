import { useLingui } from '@lingui/react/macro';
import { VenetianMask } from 'lucide-react';
import { useId } from 'react';
import { graphql } from 'react-relay';
import { Link } from 'react-router';

import { Heading, HeadingSize, Text, TextColor } from '@lorewyrm/design-system';

import { NpcLinkItem, NpcLinkList } from '../npcs/npc.styled';
import { NpcBoundary } from '../npcs/npc-boundary';
import { useRevisitedQuery } from '../relay/use-revisited-query';
import { campaignNpcsPath } from '../routing/app-path';
import type { statblockUsageQuery } from './__generated__/statblockUsageQuery.graphql';
import { StatblockNotes } from './statblock-card.styled';

export type StatblockUsageProps = { campaignId: string; statblockId: string };

function UsedBy({ campaignId, statblockId }: StatblockUsageProps) {
  const { t } = useLingui();
  const { statblock } = useRevisitedQuery<statblockUsageQuery>(
    graphql`
      query statblockUsageQuery($id: ID!) {
        statblock(id: $id) {
          npcs {
            articleId
            name
          }
        }
      }
    `,
    { id: statblockId },
  );
  const npcs = statblock?.npcs ?? [];

  return npcs.length > 0 ? (
    <NpcLinkList>
      {npcs.map(({ articleId, name }) => (
        <NpcLinkItem key={articleId}>
          <VenetianMask aria-hidden />
          <Link to={campaignNpcsPath(campaignId, articleId)}>{name}</Link>
        </NpcLinkItem>
      ))}
    </NpcLinkList>
  ) : (
    <Text color={TextColor.Muted}>{t`No NPC uses this stat block yet.`}</Text>
  );
}

export function StatblockUsage(props: StatblockUsageProps) {
  const { t } = useLingui();
  const headingId = useId();

  return (
    <StatblockNotes aria-labelledby={headingId}>
      <Heading level={3} size={HeadingSize.Small} id={headingId}>
        {t`Used by`}
      </Heading>
      <NpcBoundary>
        <UsedBy {...props} />
      </NpcBoundary>
    </StatblockNotes>
  );
}
