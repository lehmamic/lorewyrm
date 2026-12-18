import { useLingui } from '@lingui/react/macro';
import type { ReactNode } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';

import { HoverCard, HoverCardContent, HoverCardTrigger, Spinner, Text } from '@dm-tool/design-system';

import { useLocale } from '../i18n/locale-provider';
import { LinkScopeKind } from '../links/can-link';
import { LinkScope } from '../links/link-scope';
import { QueryBoundary } from '../relay/query-boundary';
import type { compendiumEntryHoverQuery } from './__generated__/compendiumEntryHoverQuery.graphql';
import { CompendiumEntryLink } from './compendium-entry-link';
import { CompendiumEntryView } from './compendium-entry-view';
import { useCompendiumPeek } from './compendium-peek-context';

function HoveredEntry({ entryId, campaignId }: { entryId: string; campaignId: string | null }) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const data = useLazyLoadQuery<compendiumEntryHoverQuery>(
    graphql`
      query compendiumEntryHoverQuery($ids: [String!]!, $campaignId: ID, $locale: String!) {
        compendiumEntriesByIds(ids: $ids, campaignId: $campaignId, locale: $locale) {
          ...compendiumEntryView_entry
        }
      }
    `,
    { ids: [entryId], campaignId, locale },
    { fetchPolicy: 'store-or-network' },
  );
  const entry = data.compendiumEntriesByIds[0];

  return entry ? (
    <CompendiumEntryView entry={entry} campaignId={campaignId} />
  ) : (
    <Text>{t`The compendium has no such entry.`}</Text>
  );
}

export function CompendiumEntryHover({ entryId, children }: { entryId: string; children: ReactNode }) {
  const { t } = useLingui();
  const campaignId = useCompendiumPeek()?.campaignId ?? null;

  return (
    <HoverCard>
      <HoverCardTrigger asChild>
        <span>
          <CompendiumEntryLink entryId={entryId}>{children}</CompendiumEntryLink>
        </span>
      </HoverCardTrigger>
      <HoverCardContent>
        <QueryBoundary
          fallback={<Spinner label={t`Loading`} />}
          errorFallback={<Text>{t`This could not be loaded`}</Text>}
        >
          <LinkScope scope={LinkScopeKind.None}>
            <HoveredEntry entryId={entryId} campaignId={campaignId} />
          </LinkScope>
        </QueryBoundary>
      </HoverCardContent>
    </HoverCard>
  );
}
