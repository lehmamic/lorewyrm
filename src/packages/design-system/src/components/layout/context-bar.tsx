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
  ContextBarActionsRoot,
  ContextBarContentRoot,
  ContextBarLabelRoot,
  ContextBarNavLink,
  ContextBarNavRoot,
  ContextBarNavSlot,
  ContextBarRoot,
  ContextBarSubRoot,
} from './context-bar.styled';
import { useScrollStrip } from './use-scroll-strip';

export type ContextBarProps = ComponentProps<'div'> & {
  label: string;
};

export function ContextBar({ label, ...props }: ContextBarProps) {
  return <ContextBarRoot data-context-row="" role="region" aria-label={label} {...props} />;
}

export function ContextBarLabel(props: ComponentProps<'span'>) {
  return <ContextBarLabelRoot {...props} />;
}

export function ContextBarContent(props: ComponentProps<'div'>) {
  return <ContextBarContentRoot {...props} />;
}

export type ContextBarNavProps = ComponentProps<'nav'> & {
  label: string;
};

export function ContextBarNav({ label, ...props }: ContextBarNavProps) {
  const ref = useScrollStrip<HTMLElement>();

  return <ContextBarNavRoot data-context-nav="" ref={ref} aria-label={label} {...props} />;
}

export function ContextBarSubNav(props: ContextBarNavProps) {
  return (
    <ContextBarSubRoot data-context-sub-bar="">
      <ContextBarNav {...props} />
    </ContextBarSubRoot>
  );
}

export type ContextBarNavItemProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  asChild?: boolean;
  active?: boolean;
  icon?: ReactNode;
};

export function ContextBarNavItem({ asChild, active, icon, children, ...props }: ContextBarNavItemProps) {
  const current = active ? 'page' : undefined;

  if (asChild && isValidElement(children)) {
    const child = Children.only(children) as ReactElement<{ children?: ReactNode }>;

    return (
      <ContextBarNavSlot aria-current={current} {...props}>
        <Slot.Slottable child={child}>
          {(content: ReactNode) => (
            <>
              {icon}
              {content}
            </>
          )}
        </Slot.Slottable>
      </ContextBarNavSlot>
    );
  }

  return (
    <ContextBarNavLink aria-current={current} {...props}>
      {icon}
      {children}
    </ContextBarNavLink>
  );
}

export function ContextBarActions(props: ComponentProps<'div'>) {
  return <ContextBarActionsRoot {...props} />;
}
