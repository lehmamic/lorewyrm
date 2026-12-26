import { useLingui } from '@lingui/react/macro';
import { type ReactNode, useCallback, useMemo, useRef, useState } from 'react';

import {
  Sheet,
  SheetContent,
  SheetSide,
  SheetTitle,
  ToolPanel,
  useMediaQuery,
  viewport,
  VisuallyHidden,
} from '@lorewyrm/design-system';

import { CompendiumPeek } from '../compendium/compendium-peek';
import { CompendiumPeekContext, useCompendiumPeek } from '../compendium/compendium-peek-context';
import { LinkScopeKind } from '../links/can-link';
import { EntryPeekContext } from '../links/entry-peek-context';
import type { EntryRef } from '../links/entry-ref';
import { LinkKind } from '../links/link-kind';
import { LinkScope } from '../links/link-scope';
import { PeekBoundary } from '../links/peek-boundary';
import { SideToolFrameContext } from '../side-tools/side-tool-frame';

type Shown = { entries: readonly string[]; isOpen: boolean };

function DetailsAboveDialog({ campaignId, children }: { campaignId: string | null; children: ReactNode }) {
  const { t } = useLingui();
  const isPhone = useMediaQuery(viewport.phone);
  const [{ entries, isOpen }, setShown] = useState<Shown>({ entries: [], isOpen: false });
  const panel = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const entryId = entries.at(-1);

  const open = useCallback((id: string) => {
    const focused = document.activeElement;
    if (focused instanceof HTMLElement && !panel.current?.contains(focused)) {
      opener.current = focused;
    }
    setShown((current) => ({
      entries: current.isOpen ? [...current.entries.filter((entry) => entry !== id), id] : [id],
      isOpen: true,
    }));
  }, []);
  const close = useCallback(() => setShown((current) => ({ ...current, isOpen: false })), []);
  const compendiumPeek = useMemo(() => ({ campaignId, open }), [campaignId, open]);
  const entryPeek = useMemo(
    () => ({
      open: (reference: EntryRef) => {
        if (reference.kind === LinkKind.Compendium) {
          open(reference.id);
        }
      },
    }),
    [open],
  );
  const goBack = entries.length > 1 ? () => setShown({ entries: entries.slice(0, -1), isOpen: true }) : null;

  return (
    <EntryPeekContext value={entryPeek}>
      <CompendiumPeekContext value={compendiumPeek}>
        {children}
        <Sheet open={isOpen} onOpenChange={(next) => !next && close()}>
          <SheetContent
            side={isPhone ? SheetSide.Bottom : SheetSide.Right}
            aria-describedby={undefined}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              opener.current?.focus({ preventScroll: true });
            }}
          >
            <VisuallyHidden asChild>
              <SheetTitle>{t`Details`}</SheetTitle>
            </VisuallyHidden>
            <ToolPanel ref={panel}>
              <SideToolFrameContext value={{ goBack, close, staysHere: true }}>
                <LinkScope scope={LinkScopeKind.Compendium}>
                  {entryId && (
                    <PeekBoundary key={entryId}>
                      <CompendiumPeek id={entryId} campaignId={campaignId} />
                    </PeekBoundary>
                  )}
                </LinkScope>
              </SideToolFrameContext>
            </ToolPanel>
          </SheetContent>
        </Sheet>
      </CompendiumPeekContext>
    </EntryPeekContext>
  );
}

export function DialogDetails({ children }: { children: ReactNode }) {
  const outer = useCompendiumPeek();

  return outer ? <DetailsAboveDialog campaignId={outer.campaignId}>{children}</DetailsAboveDialog> : <>{children}</>;
}
