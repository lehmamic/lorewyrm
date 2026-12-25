import { useLingui } from '@lingui/react/macro';
import { MousePointerClick } from 'lucide-react';

import { EmptyState, ToolPanelBody } from '@lorewyrm/design-system';

import { ArticlePeek } from '../../articles/article-peek';
import { CharacterPeek } from '../../characters/character-peek';
import { CompendiumPeek } from '../../compendium/compendium-peek';
import { parseEntryRefKey } from '../../links/entry-ref';
import { LinkKind } from '../../links/link-kind';
import { PeekBoundary } from '../../links/peek-boundary';
import { StatblockPeek } from '../../statblocks/statblock-peek';
import type { SideToolContentProps } from '../side-tool';
import { SideToolFrameContext } from '../side-tool-frame';
import { SideToolHeader } from '../side-tool-header';
import { SideToolId } from '../side-tool-id';
import { useSideTools } from '../side-tools-context';
import { nextEntry, previousEntry } from '../tool-history';
import { ScopedDetails } from './details-scope';

const bodies = {
  [LinkKind.Article]: ArticlePeek,
  [LinkKind.Character]: CharacterPeek,
  [LinkKind.Statblock]: StatblockPeek,
  [LinkKind.Compendium]: CompendiumPeek,
};

function NothingChosen() {
  const { t } = useLingui();

  return (
    <>
      <SideToolHeader title={t`Details`} />
      <ToolPanelBody>
        <EmptyState
          icon={<MousePointerClick />}
          title={t`Nothing chosen yet`}
          description={t`Click a linked name in a text to see it here.`}
        />
      </ToolPanelBody>
    </>
  );
}

export function DetailsTool({ entry, campaignId }: SideToolContentProps) {
  const { state, open, leave } = useSideTools();
  const history = state.histories[SideToolId.Details];
  const reference = entry ? parseEntryRefKey(entry) : null;
  const Body = reference && bodies[reference.kind];
  const stepTo = (target: string | null) =>
    target === null ? null : () => open({ toolId: SideToolId.Details, entry: target });

  return (
    <SideToolFrameContext
      value={{ goBack: stepTo(previousEntry(history)), goForward: stepTo(nextEntry(history)), onLeave: leave }}
    >
      {entry && Body ? (
        <ScopedDetails key={entry} opened={state.detailsScopes[entry]} campaignId={campaignId}>
          {(scopeId) => (
            <PeekBoundary>
              <Body id={reference.id} campaignId={scopeId} />
            </PeekBoundary>
          )}
        </ScopedDetails>
      ) : (
        <NothingChosen />
      )}
    </SideToolFrameContext>
  );
}
