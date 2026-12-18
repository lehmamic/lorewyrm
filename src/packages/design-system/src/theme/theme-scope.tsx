import { type ReactNode, useState } from 'react';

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

  return (
    <ThemeScopeRoot
      $tokens={tokens}
      $fill={tokens?.fill ?? null}
      $headingFont={headingFont}
      data-theme-scope={tokens ? '' : undefined}
    >
      <PortalContainerContext.Provider value={(tokens && container) ?? undefined}>
        {children}
      </PortalContainerContext.Provider>
      <div ref={setContainer} />
    </ThemeScopeRoot>
  );
}
