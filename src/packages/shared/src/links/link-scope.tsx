import { createContext, type ReactNode, useContext, useMemo } from 'react';

import { type LinkRules, LinkScopeKind } from './can-link';
import type { EntryRef } from './entry-ref';
import type { LinkKind } from './link-kind';

const LinkScopeContext = createContext<LinkRules>({ scope: LinkScopeKind.None, self: null });

export type LinkScopeProps = {
  scope?: LinkScopeKind;
  self?: EntryRef;
  children: ReactNode;
};

export function LinkScope({ scope, self, children }: LinkScopeProps) {
  const inherited = useLinkRules();
  const nextScope = scope ?? inherited.scope;
  const kind: LinkKind | undefined = self?.kind;
  const id = self?.id;
  const value = useMemo<LinkRules>(
    () => ({ scope: nextScope, self: kind && id ? { kind, id } : null }),
    [nextScope, kind, id],
  );

  return <LinkScopeContext value={value}>{children}</LinkScopeContext>;
}

export function useLinkRules(): LinkRules {
  return useContext(LinkScopeContext);
}
