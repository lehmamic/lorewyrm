import { useLingui } from '@lingui/react/macro';
import { type KeyboardEvent, useEffect, useRef, useState } from 'react';

import {
  AppShellAside,
  AppShellAsideKind,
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
import { readSideToolWidth, sideToolWidth, sideToolWidthStorageKey } from './panel-storage';
import { sideToolPanelId } from './side-tool-elements';
import { SideToolButtons } from './side-tool-rail';
import { useSideTools } from './side-tools-context';
import { currentEntry } from './tool-history';

function MountedTools() {
  const { campaignId } = useActiveContext();
  const { tools, state } = useSideTools();

  return tools
    .filter(({ id }) => state.mountedIds.includes(id))
    .map(({ id, Content }) => (
      <ToolPanel key={`${state.contextKey}:${id}`} hidden={id !== state.view?.toolId}>
        <Content entry={currentEntry(state.histories[id])} campaignId={campaignId} />
      </ToolPanel>
    ));
}

export function SideToolPanel() {
  const { i18n, t } = useLingui();
  const { storage } = usePlatform();
  const { tools, state, shown, isSheet, close, returnFocus } = useSideTools();
  const [width, setWidth] = useState(() => readSideToolWidth(storage.get(sideToolWidthStorageKey)));
  const content = useRef<HTMLDivElement>(null);
  const { focusRequests, keepsFocus } = state;
  const tool = tools.find(({ id }) => id === state.view?.toolId);
  const title = tool ? i18n._(tool.title) : '';

  useEffect(() => {
    if (focusRequests > 0) {
      content.current?.focus({ preventScroll: true });
    }
  }, [focusRequests]);

  const changeWidth = (next: number) => {
    storage.set(sideToolWidthStorageKey, String(next));
    setWidth(next);
  };
  const closeOnEscape = (event: KeyboardEvent<HTMLElement>) => {
    const isInside = event.target instanceof Node && event.currentTarget.contains(event.target);

    if (event.key === 'Escape' && isInside && !event.defaultPrevented) {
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
                content.current?.focus({ preventScroll: true });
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
        kind={AppShellAsideKind.Tool}
        label={t`Tool: ${title}`}
        resizeLabel={t`Width of the tool panel`}
        width={width}
        minWidth={sideToolWidth.min}
        maxWidth={sideToolWidth.max}
        onWidthChange={changeWidth}
        onKeyDown={closeOnEscape}
      >
        {mountedTools}
      </AppShellAside>
    </KeptView>
  );
}
