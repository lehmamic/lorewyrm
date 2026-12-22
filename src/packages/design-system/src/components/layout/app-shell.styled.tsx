import { css, styled } from 'next-yak';
import { Slot } from 'radix-ui';

import { viewport } from '../../styles/breakpoint';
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

  @media ${viewport.belowLaptop} {
    display: flex;
    flex-direction: column;

    &[data-context-bar],
    &[data-context-bar]:has([data-context-sub-bar]) {
      --layout-shell-top-height: var(--layout-header-height);
    }

    & > main {
      flex: 1 0 auto;
    }

    &:has([data-shell-aside]) {
      --shell-context-row-height: var(--layout-context-bar-height);
      --shell-sub-row-height: 0px;

      & > [data-shell-top] {
        display: block;
      }
    }

    &:has([data-shell-aside]):has([data-context-row] [data-context-nav]) {
      --shell-context-row-height: calc(
        var(--control-height-sm) + var(--control-height-lg) + var(--space-1) * 2 + var(--space-1-5) * 2 +
          var(--border-width)
      );
    }

    &:has([data-shell-aside]):has([data-context-sub-bar]) {
      --shell-sub-row-height: calc(var(--control-height-lg) + var(--space-1) * 2 + var(--border-width));
    }

    &[data-context-bar]:has([data-shell-aside]),
    &[data-context-bar]:has([data-shell-aside]):has([data-context-sub-bar]) {
      --layout-shell-top-height: calc(
        var(--layout-header-height) + var(--shell-context-row-height) + var(--shell-sub-row-height)
      );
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

  @media ${viewport.fromTablet} {
    &:has(> [data-tool-rail]) {
      --layout-tool-rail-inset: var(--layout-tool-rail-width);
    }
  }

  @media ${viewport.belowLaptop} {
    flex: 1 0 auto;
  }

  @media ${viewport.fromLaptop} {
    & > main {
      min-width: var(--layout-main-min-width);
    }
  }
`;

export const AppShellTop = styled.div`
  position: sticky;
  top: 0;
  z-index: var(--z-sticky);

  @media ${viewport.belowLaptop} {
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

  @media ${viewport.belowLaptop} {
    position: sticky;
    top: 0;
    z-index: var(--z-sticky);
    flex: none;
  }

  @media ${viewport.phone} {
    gap: var(--space-2);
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

  @media ${viewport.phone} {
    gap: var(--space-1);
  }
`;

export const AppShellMainRoot = styled.main`
  container: main / inline-size;
  min-width: 0;
  min-height: 0;
`;
