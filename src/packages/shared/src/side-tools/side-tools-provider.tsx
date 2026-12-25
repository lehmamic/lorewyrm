import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigationType } from 'react-router';

import { useMediaQuery, viewport } from '@lorewyrm/design-system';

import { CompendiumPeekContext } from '../compendium/compendium-peek-context';
import { EntryPeekContext, type PeekOptions } from '../links/entry-peek-context';
import { type EntryRef, entryRefKey, parseEntryRefKey } from '../links/entry-ref';
import { LinkKind } from '../links/link-kind';
import { OpenEntryContext } from '../links/open-entry-context';
import { usePlatform } from '../platform/platform-context';
import { UrlHistory, useChangeSearchParams } from '../routing/url-state';
import { useActiveContext } from '../routing/use-active-context';
import { useCurrentView } from '../routing/use-current-view';
import { DetailsScopeProvider } from './details/details-scope';
import { sideToolStorageKey } from './panel-storage';
import type { SideTool } from './side-tool';
import { isInSideTools, sideToolButtonId } from './side-tool-elements';
import { SideToolId } from './side-tool-id';
import { hasSideTool, sideToolNavigation, writeSideTool } from './side-tool-url';
import { SideToolsContext } from './side-tools-context';
import { hideView, moveTo, openView, rememberScope, type SideToolView, startState } from './side-tools-state';
import { currentEntry } from './tool-history';

function openEntryOf(view: SideToolView | null): EntryRef | null {
  if (!view?.entry) {
    return null;
  }
  switch (view.toolId) {
    case SideToolId.Details:
      return parseEntryRefKey(view.entry);
    case SideToolId.Compendium:
      return { kind: LinkKind.Compendium, id: view.entry };
    default:
      return null;
  }
}

export function SideToolsProvider({ tools, children }: { tools: readonly SideTool[]; children: ReactNode }) {
  const { storage } = usePlatform();
  const location = useLocation();
  const navigationType = useNavigationType();
  const changeSearchParams = useChangeSearchParams();
  const { campaignId, worldId } = useActiveContext();
  const currentView = useCurrentView();
  const isDocked = !useMediaQuery(viewport.belowLaptop);
  const isSheet = useMediaQuery(viewport.phone);
  const opener = useRef<HTMLElement | null>(null);
  const place = { location, contextKey: campaignId ?? worldId };
  const surroundings = { toolIds: tools.map(({ id }) => id), isDocked };
  const [state, setState] = useState(() => startState(place, surroundings, storage.get(sideToolStorageKey)));

  if (state.location !== location) {
    setState(moveTo(state, place, navigationType, surroundings));
  }

  const wanted = state.isOpen ? state.view : null;
  const wantedId = wanted?.toolId ?? '';

  useEffect(() => {
    if (isDocked) {
      storage.set(sideToolStorageKey, wantedId);
    }
  }, [isDocked, storage, wantedId]);

  useEffect(() => {
    if (isDocked && wanted && !hasSideTool(new URLSearchParams(location.search))) {
      changeSearchParams(
        (current) => (hasSideTool(current) ? current : writeSideTool(current, wanted)),
        UrlHistory.Replace,
        sideToolNavigation,
      );
    }
  }, [changeSearchParams, isDocked, location, wanted]);

  const available = useMemo(
    () => tools.filter(({ isAvailable }) => isAvailable?.(currentView) ?? true),
    [currentView, tools],
  );
  const shown = wanted && available.some(({ id }) => id === wanted.toolId) ? wanted : null;

  const open = useCallback(
    (view: SideToolView, options?: PeekOptions) => {
      if (document.activeElement instanceof HTMLElement && !isInSideTools(document.activeElement)) {
        opener.current = document.activeElement;
      }
      setState((current) => openView(current, view, options));
      changeSearchParams((current) => writeSideTool(current, view), UrlHistory.Push, sideToolNavigation);
    },
    [changeSearchParams],
  );
  const { histories } = state;
  const openTool = useCallback(
    (toolId: string, options?: PeekOptions) => open({ toolId, entry: currentEntry(histories[toolId]) }, options),
    [histories, open],
  );
  const leave = useCallback(() => setState(hideView), []);
  const returnFocus = useCallback(() => {
    const target = opener.current?.isConnected ? opener.current : document.getElementById(sideToolButtonId(wantedId));
    target?.focus({ preventScroll: true });
  }, [wantedId]);
  const close = useCallback(() => {
    if (!isSheet && isInSideTools(document.activeElement)) {
      returnFocus();
    }
    setState(hideView);
    changeSearchParams((current) => writeSideTool(current, null), UrlHistory.Push, sideToolNavigation);
  }, [changeSearchParams, isSheet, returnFocus]);

  const sideTools = useMemo(
    () => ({ tools: available, state, shown, isSheet, open, openTool, close, leave, returnFocus }),
    [available, close, isSheet, leave, open, openTool, returnFocus, shown, state],
  );
  const entryPeek = useMemo(
    () => ({
      open: (reference: EntryRef, options?: PeekOptions) => {
        const entry = entryRefKey(reference);
        setState((current) => rememberScope(current, entry, options?.scope));
        open({ toolId: SideToolId.Details, entry }, options);
      },
    }),
    [open],
  );
  const compendiumPeek = useMemo(
    () => ({
      campaignId,
      open: (id: string, options?: PeekOptions) => entryPeek.open({ kind: LinkKind.Compendium, id }, options),
    }),
    [campaignId, entryPeek],
  );
  const openEntry = useMemo(() => openEntryOf(shown), [shown]);

  return (
    <SideToolsContext value={sideTools}>
      <EntryPeekContext value={entryPeek}>
        <CompendiumPeekContext value={compendiumPeek}>
          <OpenEntryContext value={openEntry}>
            <DetailsScopeProvider>{children}</DetailsScopeProvider>
          </OpenEntryContext>
        </CompendiumPeekContext>
      </EntryPeekContext>
    </SideToolsContext>
  );
}
