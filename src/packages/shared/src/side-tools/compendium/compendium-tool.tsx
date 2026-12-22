import { useLingui } from '@lingui/react/macro';
import { CloudOff } from 'lucide-react';
import { useMemo } from 'react';

import { EmptyState, Spinner, ToolPanel, ToolPanelBody } from '@lorewyrm/design-system';

import { CompendiumPeek } from '../../compendium/compendium-peek';
import { CompendiumPeekContext } from '../../compendium/compendium-peek-context';
import { EntryPeekContext, type PeekOptions, useEntryPeek } from '../../links/entry-peek-context';
import type { EntryRef } from '../../links/entry-ref';
import { LinkKind } from '../../links/link-kind';
import { PeekBoundary } from '../../links/peek-boundary';
import { QueryBoundary } from '../../relay/query-boundary';
import type { SideToolContentProps } from '../side-tool';
import { SideToolFrameContext } from '../side-tool-frame';
import { SideToolHeader } from '../side-tool-header';
import { SideToolId } from '../side-tool-id';
import { useSideTools } from '../side-tools-context';
import { previousEntry } from '../tool-history';
import { CompendiumToolSearch } from './compendium-tool-search';

export function CompendiumTool({ entry, campaignId }: SideToolContentProps) {
  const { t } = useLingui();
  const { state, open } = useSideTools();
  const outerPeek = useEntryPeek();
  const compendiumPeek = useMemo(
    () => ({
      campaignId,
      open: (id: string, options?: PeekOptions) => open({ toolId: SideToolId.Compendium, entry: id }, options),
    }),
    [campaignId, open],
  );
  const entryPeek = useMemo(
    () => ({
      open: (reference: EntryRef, options?: PeekOptions) =>
        reference.kind === LinkKind.Compendium
          ? compendiumPeek.open(reference.id, options)
          : outerPeek?.open(reference, options),
    }),
    [compendiumPeek, outerPeek],
  );
  const goBack = () =>
    open({ toolId: SideToolId.Compendium, entry: previousEntry(state.histories[SideToolId.Compendium]) });

  return (
    <EntryPeekContext value={entryPeek}>
      <CompendiumPeekContext value={compendiumPeek}>
        <ToolPanel hidden={entry !== null}>
          <SideToolHeader title={t`Compendium`} />
          <ToolPanelBody>
            <QueryBoundary
              fallback={<Spinner label={t`Loading`} />}
              errorFallback={
                <EmptyState
                  icon={<CloudOff />}
                  title={t`This could not be loaded`}
                  description={t`Check your connection and reload the page.`}
                />
              }
            >
              <CompendiumToolSearch campaignId={campaignId} />
            </QueryBoundary>
          </ToolPanelBody>
        </ToolPanel>
        {entry && (
          <SideToolFrameContext value={{ goBack }}>
            <PeekBoundary key={entry}>
              <CompendiumPeek id={entry} campaignId={campaignId} />
            </PeekBoundary>
          </SideToolFrameContext>
        )}
      </CompendiumPeekContext>
    </EntryPeekContext>
  );
}
