import { useLingui } from '@lingui/react/macro';
import type { ReactNode } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';

import {
  Alert,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Spinner,
  Text,
  TextColor,
  Tone,
} from '@dm-tool/design-system';

import { useLocale } from '../i18n/locale-provider';
import { MarkdownText } from '../markdown/markdown-text';
import { QueryBoundary } from '../relay/query-boundary';
import type { compendiumEntryDialogQuery } from './__generated__/compendiumEntryDialogQuery.graphql';

function EntryPlaceholder({ children }: { children: ReactNode }) {
  const { t } = useLingui();

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t`Compendium entry`}</DialogTitle>
      </DialogHeader>
      <DialogBody>{children}</DialogBody>
    </>
  );
}

type CompendiumEntryProps = { entryId: string; campaignId: string | null };

function CompendiumEntry({ entryId, campaignId }: CompendiumEntryProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const data = useLazyLoadQuery<compendiumEntryDialogQuery>(
    graphql`
      query compendiumEntryDialogQuery($ids: [String!]!, $locale: String!, $campaignId: ID) {
        compendiumEntriesByIds(ids: $ids, locale: $locale, campaignId: $campaignId) {
          id
          name
          type
          description
          restricted
          sources {
            source
            page
          }
        }
      }
    `,
    { ids: [entryId], locale, campaignId },
    { fetchPolicy: 'store-and-network' },
  );
  const entry = data.compendiumEntriesByIds[0];

  if (!entry || entry.restricted) {
    return (
      <EntryPlaceholder>
        <Alert title={t`This entry is not available to you.`} />
      </EntryPlaceholder>
    );
  }

  const sources = entry.sources.map(({ source, page }) => (page ? t`${source}, page ${page}` : source));

  return (
    <>
      <DialogHeader>
        <DialogTitle>{entry.name}</DialogTitle>
        <DialogDescription>{[entry.type, ...sources].join(' · ')}</DialogDescription>
      </DialogHeader>
      <DialogBody>
        {entry.description ? (
          <MarkdownText>{entry.description}</MarkdownText>
        ) : (
          <Text color={TextColor.Muted}>{t`This entry has no description.`}</Text>
        )}
      </DialogBody>
    </>
  );
}

export function CompendiumEntryDialog({
  entryId,
  campaignId,
  onClose,
}: CompendiumEntryProps & { onClose: () => void }) {
  const { t } = useLingui();

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent closeLabel={t`Close`} aria-describedby={undefined}>
        <QueryBoundary
          fallback={
            <EntryPlaceholder>
              <Spinner label={t`Loading`} />
            </EntryPlaceholder>
          }
          errorFallback={
            <EntryPlaceholder>
              <Alert tone={Tone.Danger} title={t`The entry could not be loaded.`} />
            </EntryPlaceholder>
          }
        >
          <CompendiumEntry entryId={entryId} campaignId={campaignId} />
        </QueryBoundary>
      </DialogContent>
    </Dialog>
  );
}
