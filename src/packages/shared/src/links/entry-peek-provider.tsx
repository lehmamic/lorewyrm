import { useLingui } from '@lingui/react/macro';
import { type ReactNode, useCallback, useMemo, useState } from 'react';
import { useLocation } from 'react-router';

import { Sheet, SheetContent, SheetSide } from '@dm-tool/design-system';

import { ArticlePeek } from '../articles/article-peek';
import { CharacterPeek } from '../characters/character-peek';
import { CompendiumPeek } from '../compendium/compendium-peek';
import { CompendiumPeekContext } from '../compendium/compendium-peek-context';
import { QueryBoundary } from '../relay/query-boundary';
import { StatblockPeek } from '../statblocks/statblock-peek';
import { EntryPeekContext, type PeekOptions } from './entry-peek-context';
import { type EntryRef, entryRefKey } from './entry-ref';
import { LinkKind } from './link-kind';
import { OpenEntryContext } from './open-entry-context';
import { PeekMessage } from './peek-frame';

const bodies = {
  [LinkKind.Article]: ArticlePeek,
  [LinkKind.Character]: CharacterPeek,
  [LinkKind.Statblock]: StatblockPeek,
  [LinkKind.Compendium]: CompendiumPeek,
};

function PeekBody({ reference, campaignId }: { reference: EntryRef; campaignId: string | null }) {
  const Body = bodies[reference.kind];

  return <Body id={reference.id} campaignId={campaignId} />;
}

type PeekState = { reference: EntryRef; pathname: string; isOpen: boolean; keepsFocus: boolean };

export function EntryPeekProvider({ campaignId, children }: { campaignId: string | null; children: ReactNode }) {
  const { t } = useLingui();
  const { pathname } = useLocation();
  const [peek, setPeek] = useState<PeekState | null>(null);
  const open = useCallback(
    ({ kind, id }: EntryRef, options?: PeekOptions) =>
      setPeek((current) => ({
        reference: { kind, id },
        pathname,
        isOpen: true,
        keepsFocus: options?.keepsFocus ?? (current?.isOpen === true && current.keepsFocus),
      })),
    [pathname],
  );

  if (peek?.isOpen && peek.pathname !== pathname) {
    setPeek({ ...peek, isOpen: false });
  }

  const setIsOpen = useCallback((isOpen: boolean) => setPeek((current) => current && { ...current, isOpen }), []);
  const value = useMemo(() => ({ open, close: () => setIsOpen(false) }), [open, setIsOpen]);
  const compendiumValue = useMemo(
    () => ({
      campaignId,
      open: (id: string, options?: PeekOptions) => open({ kind: LinkKind.Compendium, id }, options),
    }),
    [campaignId, open],
  );

  const keepsFocus = peek?.keepsFocus ?? false;

  return (
    <EntryPeekContext value={value}>
      <CompendiumPeekContext value={compendiumValue}>
        <OpenEntryContext value={peek?.isOpen ? peek.reference : null}>{children}</OpenEntryContext>
        <Sheet open={peek?.isOpen ?? false} onOpenChange={setIsOpen} modal={!keepsFocus}>
          <SheetContent
            aria-describedby={undefined}
            side={keepsFocus ? SheetSide.Left : SheetSide.Right}
            keepsFocus={keepsFocus}
          >
            {peek && (
              <QueryBoundary
                key={entryRefKey(peek.reference)}
                fallback={<PeekMessage title={t`Loading`} />}
                errorFallback={
                  <PeekMessage
                    title={t`This could not be loaded`}
                    description={t`Check your connection and reload the page.`}
                  />
                }
              >
                <PeekBody reference={peek.reference} campaignId={campaignId} />
              </QueryBoundary>
            )}
          </SheetContent>
        </Sheet>
      </CompendiumPeekContext>
    </EntryPeekContext>
  );
}
