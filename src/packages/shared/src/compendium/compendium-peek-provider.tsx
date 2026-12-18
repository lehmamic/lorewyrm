import { useLingui } from '@lingui/react/macro';
import { SearchX } from 'lucide-react';
import { type ReactNode, useCallback, useMemo, useState } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';
import { Link, useLocation } from 'react-router';

import {
  Button,
  ControlSize,
  EmptyState,
  Sheet,
  SheetBody,
  SheetContent,
  SheetHeader,
  SheetTitle,
  Spinner,
} from '@dm-tool/design-system';

import { useLocale } from '../i18n/locale-provider';
import { QueryBoundary } from '../relay/query-boundary';
import { compendiumEntryPath } from '../routing/app-path';
import type { compendiumPeekProviderQuery } from './__generated__/compendiumPeekProviderQuery.graphql';
import { CompendiumEntryView } from './compendium-entry-view';
import { CompendiumPeekContext } from './compendium-peek-context';

function PeekEntry({ entryId, campaignId }: { entryId: string; campaignId: string | null }) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const data = useLazyLoadQuery<compendiumPeekProviderQuery>(
    graphql`
      query compendiumPeekProviderQuery($ids: [String!]!, $campaignId: ID, $locale: String!) {
        compendiumEntriesByIds(ids: $ids, campaignId: $campaignId, locale: $locale) {
          name
          ...compendiumEntryView_entry
        }
      }
    `,
    { ids: [entryId], campaignId, locale },
    { fetchPolicy: 'store-or-network' },
  );
  const entry = data.compendiumEntriesByIds[0];

  if (!entry) {
    return <PeekMessage title={t`Entry not found`} description={t`The compendium has no such entry.`} />;
  }

  return (
    <>
      <SheetHeader
        closeLabel={t`Close`}
        actions={
          campaignId && (
            <Button asChild size={ControlSize.Small}>
              <Link to={compendiumEntryPath(campaignId, entryId)}>{t`Open`}</Link>
            </Button>
          )
        }
      >
        <SheetTitle>{entry.name}</SheetTitle>
      </SheetHeader>
      <SheetBody>
        <CompendiumEntryView entry={entry} campaignId={campaignId} />
      </SheetBody>
    </>
  );
}

function PeekMessage({ title, description }: { title: string; description?: string }) {
  const { t } = useLingui();

  return (
    <>
      <SheetHeader closeLabel={t`Close`}>
        <SheetTitle>{title}</SheetTitle>
      </SheetHeader>
      <SheetBody>
        {description ? <EmptyState icon={<SearchX />} title={description} /> : <Spinner label={title} />}
      </SheetBody>
    </>
  );
}

type PeekState = { entryId: string; pathname: string; isOpen: boolean };

export function CompendiumPeekProvider({ campaignId, children }: { campaignId: string | null; children: ReactNode }) {
  const { t } = useLingui();
  const { pathname } = useLocation();
  const [peek, setPeek] = useState<PeekState | null>(null);
  const open = useCallback((entryId: string) => setPeek({ entryId, pathname, isOpen: true }), [pathname]);

  if (peek?.isOpen && peek.pathname !== pathname) {
    setPeek({ ...peek, isOpen: false });
  }

  const value = useMemo(() => ({ campaignId, open }), [campaignId, open]);

  return (
    <CompendiumPeekContext value={value}>
      {children}
      <Sheet
        open={peek?.isOpen ?? false}
        onOpenChange={(isOpen) => setPeek((current) => current && { ...current, isOpen })}
      >
        <SheetContent aria-describedby={undefined}>
          {peek && (
            <QueryBoundary
              key={peek.entryId}
              fallback={<PeekMessage title={t`Loading`} />}
              errorFallback={
                <PeekMessage
                  title={t`This could not be loaded`}
                  description={t`Check your connection and reload the page.`}
                />
              }
            >
              <PeekEntry entryId={peek.entryId} campaignId={campaignId} />
            </QueryBoundary>
          )}
        </SheetContent>
      </Sheet>
    </CompendiumPeekContext>
  );
}
