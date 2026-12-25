import { type ReactNode, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

import { HeadingFont } from './heading-font';
import { PortalContainerContext } from './portal-container';
import { ThemeScopeRoot } from './theme-scope.styled';
import type { ThemeScopeTokens } from './theme-scope-tokens';

export type ThemeScopeProps = {
  tokens: ThemeScopeTokens | null;
  headingFont?: HeadingFont;
  children: ReactNode;
};

export function ThemeScope({ tokens, headingFont = HeadingFont.Sans, children }: ThemeScopeProps) {
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const [isMounted, setIsMounted] = useState(false);
  // A modal dialog around the scope hides everything from screen readers that is on the body when it opens.
  useEffect(() => setIsMounted(true), []);
  const scope = {
    $tokens: tokens,
    $fill: tokens?.fill ?? null,
    $surface: tokens?.surface ?? null,
    $lines: tokens?.lines ?? null,
    $header: tokens?.header ?? null,
    $headingFont: headingFont,
    'data-theme-scope': tokens ? '' : undefined,
  };

  return (
    <ThemeScopeRoot {...scope}>
      <PortalContainerContext.Provider value={(tokens && container) ?? undefined}>
        {children}
      </PortalContainerContext.Provider>
      {tokens && isMounted && createPortal(<ThemeScopeRoot {...scope} ref={setContainer} />, document.body)}
    </ThemeScopeRoot>
  );
}
