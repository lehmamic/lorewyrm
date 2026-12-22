import { Slot } from 'radix-ui';
import {
  type AnchorHTMLAttributes,
  Children,
  type ComponentProps,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from 'react';

import {
  AppShellActionsRoot,
  AppShellBody,
  AppShellBrandRoot,
  AppShellHeaderRoot,
  AppShellMainRoot,
  AppShellNavLink,
  AppShellNavRoot,
  AppShellNavSlot,
  AppShellRoot,
  AppShellTop,
} from './app-shell.styled';
import { useScrollStrip } from './use-scroll-strip';

export type AppShellProps = ComponentProps<'div'> & {
  header: ReactNode;
  contextBar?: ReactNode;
  aside?: ReactNode;
  toolPanel?: ReactNode;
  toolRail?: ReactNode;
};

export function AppShell({ header, contextBar, aside, toolPanel, toolRail, children, ...props }: AppShellProps) {
  return (
    <AppShellRoot data-context-bar={contextBar ? '' : undefined} {...props}>
      <AppShellTop data-shell-top="">
        {header}
        {contextBar}
      </AppShellTop>
      {aside || toolPanel || toolRail ? (
        <AppShellBody data-shell-body="">
          {children}
          {toolPanel}
          {aside}
          {toolRail}
        </AppShellBody>
      ) : (
        children
      )}
    </AppShellRoot>
  );
}

export function AppShellHeader(props: ComponentProps<'header'>) {
  return <AppShellHeaderRoot {...props} />;
}

export function AppShellBrand(props: ComponentProps<'div'>) {
  return <AppShellBrandRoot {...props} />;
}

export type AppShellNavProps = ComponentProps<'nav'> & {
  label: string;
};

export function AppShellNav({ label, ...props }: AppShellNavProps) {
  const ref = useScrollStrip<HTMLElement>();

  return <AppShellNavRoot ref={ref} aria-label={label} {...props} />;
}

export type AppShellNavItemProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  asChild?: boolean;
  active?: boolean;
  icon?: ReactNode;
};

export function AppShellNavItem({ asChild, active, icon, children, ...props }: AppShellNavItemProps) {
  const current = active ? 'page' : undefined;

  if (asChild && isValidElement(children)) {
    const child = Children.only(children) as ReactElement<{ children?: ReactNode }>;

    return (
      <AppShellNavSlot aria-current={current} {...props}>
        <Slot.Slottable child={child}>
          {(content: ReactNode) => (
            <>
              {icon}
              {content}
            </>
          )}
        </Slot.Slottable>
      </AppShellNavSlot>
    );
  }

  return (
    <AppShellNavLink aria-current={current} {...props}>
      {icon}
      {children}
    </AppShellNavLink>
  );
}

export function AppShellActions(props: ComponentProps<'div'>) {
  return <AppShellActionsRoot {...props} />;
}

export function AppShellMain(props: ComponentProps<'main'>) {
  return <AppShellMainRoot {...props} />;
}
