import { useLingui } from '@lingui/react/macro';
import { type KeyboardEvent, useEffect, useRef, useState } from 'react';

import {
  AppShellAside,
  Sheet,
  SheetContent,
  SheetHeader,
  SheetSide,
  SheetTitle,
  ToolPanel,
} from '@lorewyrm/design-system';

import { KeptView } from '../kept-view/kept-view';
import { usePlatform } from '../platform/platform-context';
import { useActiveContext } from '../routing/use-active-context';
import { readSideToolWidth, sideToolWidth } from './panel-storage';
import { focusShownTool, isKeepingEscape, sideToolPanelId } from './side-tool-elements';
import { SideToolButtons } from './side-tool-rail';
import { useSideTools } from './side-tools-context';
import { currentEntry } from './tool-history';

function MountedTools() {
  const { campaignId } = useActiveContext();
  const { tools, state } = useSideTools();

  return tools
    .filter(({ id }) => state.mountedIds.includes(id))
    .map(({ id, Content, outlivesContext }) => (
      <ToolPanel
        key={outlivesContext ? id : `${state.contextKey}:${id}`}
        data-side-tool={id}
        hidden={id !== state.view?.toolId}
      >
        <Content entry={currentEntry(state.histories[id])} campaignId={campaignId} />
      </ToolPanel>
    ));
}

export function SideToolPanel() {
  const { i18n, t } = useLingui();
  const { storage } = usePlatform();
  const { tools, state, shown, isSheet, close, returnFocus } = useSideTools();
  const [changedWidths, setChangedWidths] = useState<Readonly<Record<string, number>>>({});
  const content = useRef<HTMLDivElement>(null);
  const { focusRequests, keepsFocus } = state;
  const tool = tools.find(({ id }) => id === state.view?.toolId);
  const title = tool ? i18n._(tool.title) : '';
  const limits = tool?.width ?? sideToolWidth;
  const width = changedWidths[limits.storageKey] ?? readSideToolWidth(storage.get(limits.storageKey), limits);

  useEffect(() => {
    if (focusRequests > 0) {
      focusShownTool(content.current);
    }
  }, [focusRequests]);

  const changeWidth = (next: number) => {
    storage.set(limits.storageKey, String(next));
    setChangedWidths((widths) => ({ ...widths, [limits.storageKey]: next }));
  };
  const closeOnEscape = (event: KeyboardEvent<HTMLElement>) => {
    const isInside = event.target instanceof Node && event.currentTarget.contains(event.target);

    if (event.key === 'Escape' && isInside && !event.defaultPrevented && !isKeepingEscape(event.target)) {
      event.preventDefault();
      close();
    }
  };
  const mountedTools = (
    <ToolPanel ref={content} tabIndex={-1} data-side-tools="">
      <MountedTools />
    </ToolPanel>
  );

  if (isSheet) {
    return (
      <KeptView isShown={shown !== null}>
        <Sheet open onOpenChange={(isOpen) => !isOpen && close()} modal={!keepsFocus}>
          <SheetContent
            id={sideToolPanelId}
            side={SheetSide.Bottom}
            keepsFocus={keepsFocus}
            aria-describedby={undefined}
            onOpenAutoFocus={(event) => {
              event.preventDefault();
              if (!keepsFocus) {
                focusShownTool(content.current);
              }
            }}
            onEscapeKeyDown={(event) => {
              if (isKeepingEscape(event.target)) {
                event.preventDefault();
              }
            }}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              returnFocus();
            }}
          >
            <SheetHeader closeLabel={t`Close`} actions={<SideToolButtons />}>
              <SheetTitle>{title}</SheetTitle>
            </SheetHeader>
            {mountedTools}
          </SheetContent>
        </Sheet>
      </KeptView>
    );
  }

  return (
    <KeptView isShown={shown !== null}>
      <AppShellAside
        id={sideToolPanelId}
        label={t`Tool: ${title}`}
        resizeLabel={t`Width of the tool panel`}
        width={width}
        minWidth={limits.min}
        maxWidth={limits.max}
        onWidthChange={changeWidth}
        onKeyDown={closeOnEscape}
      >
        {mountedTools}
      </AppShellAside>
    </KeptView>
  );
}
