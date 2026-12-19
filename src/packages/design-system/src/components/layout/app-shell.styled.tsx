import { css, styled } from 'next-yak';
import { Slot } from 'radix-ui';

import { focusRing } from '../../styles/focus';
import { scrollStrip } from '../../styles/scroll-strip';

export const AppShellRoot = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: auto minmax(0, 1fr);
  min-height: 100dvh;

  &[data-context-bar] {
    --layout-shell-top-height: calc(var(--layout-header-height) + var(--layout-context-bar-height));
  }

  &[data-context-bar]:has([data-context-sub-bar]) {
    --layout-shell-top-height: calc(
      var(--layout-header-height) + var(--layout-context-bar-height) + var(--layout-context-sub-bar-height)
    );
  }

  @media (max-width: 820px) {
    display: flex;
    flex-direction: column;

    &[data-context-bar],
    &[data-context-bar]:has([data-context-sub-bar]) {
      --layout-shell-top-height: var(--layout-header-height);
    }

    & > main {
      flex: 1 0 auto;
    }
  }
`;

export const AppShellBody = styled.div`
  display: flex;
  min-width: 0;
  min-height: 0;

  & > main {
    flex: 1;
  }

  @media (max-width: 820px) {
    flex: 1 0 auto;
  }
`;

export const AppShellTop = styled.div`
  position: sticky;
  top: 0;
  z-index: var(--z-sticky);

  @media (max-width: 820px) {
    display: contents;
  }
`;

export const AppShellHeaderRoot = styled.header`
  display: flex;
  align-items: center;
  gap: var(--space-3-5);
  min-width: 0;
  height: var(--layout-header-height);
  padding: 0 var(--space-3-5);
  border-bottom: var(--border-width) solid var(--border);
  background: var(--surface);

  @media (max-width: 820px) {
    position: sticky;
    top: 0;
    z-index: var(--z-sticky);
    flex: none;
  }
`;

export const AppShellBrandRoot = styled.div`
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--space-2);
  color: var(--text);
  font-weight: var(--font-weight-bold);

  & a {
    display: flex;
    align-items: center;
    border-radius: var(--radius-sm);
    color: inherit;
    text-decoration: none;

    ${focusRing};
  }
`;

export const AppShellNavRoot = styled.nav`
  display: flex;
  align-items: center;
  gap: var(--space-0-5);
  min-width: 0;

  ${scrollStrip};
`;

const navItemStyles = css`
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: var(--space-2);
  height: var(--control-height-md);
  padding: 0 var(--space-3);
  border-radius: var(--radius-sm);
  color: var(--muted);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-semibold);
  text-decoration: none;
  white-space: nowrap;
  transition: var(--transition-colors);

  ${focusRing};

  &:hover {
    background: var(--hover);
    color: var(--text);
  }

  &[aria-current='page'] {
    background: linear-gradient(180deg, var(--brand-soft), transparent);
    box-shadow: inset 0 calc(var(--border-width) * -2) 0 var(--brand);
    color: var(--text);
  }

  & > svg {
    flex: none;
    width: var(--icon-size-md);
    height: var(--icon-size-md);
  }
`;

export const AppShellNavLink = styled.a`
  ${navItemStyles};
`;

export const AppShellNavSlot = styled(Slot.Root)`
  ${navItemStyles};
`;

export const AppShellActionsRoot = styled.div`
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--space-2);
  margin-left: auto;
`;

export const AppShellMainRoot = styled.main`
  min-width: 0;
  min-height: 0;
`;
