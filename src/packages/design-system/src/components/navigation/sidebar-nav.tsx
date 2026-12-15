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
  NavItemBadge,
  NavItemLabel,
  NavSectionLabel,
  StyledNavItem,
  StyledNavItemSlot,
  StyledNavList,
  StyledNavSection,
} from './sidebar-nav.styled';

type NavListProps = ComponentProps<'nav'> & {
  label: string;
};

export function NavList({ label, ...props }: NavListProps) {
  return <StyledNavList aria-label={label} {...props} />;
}

type NavSectionProps = ComponentProps<'div'> & {
  label?: ReactNode;
};

export function NavSection({ label, children, ...props }: NavSectionProps) {
  return (
    <StyledNavSection {...props}>
      {label && <NavSectionLabel>{label}</NavSectionLabel>}
      {children}
    </StyledNavSection>
  );
}

type NavItemProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  asChild?: boolean;
  active?: boolean;
  icon?: ReactNode;
  badge?: ReactNode;
};

export function NavItem({ asChild, active, icon, badge, children, ...props }: NavItemProps) {
  const current = active ? 'page' : undefined;

  if (asChild && isValidElement(children)) {
    const child = Children.only(children) as ReactElement<{ children?: ReactNode }>;

    return (
      <StyledNavItemSlot aria-current={current} {...props}>
        <Slot.Slottable child={child}>
          {(content: ReactNode) => (
            <>
              {icon}
              <NavItemLabel>{content}</NavItemLabel>
              {badge !== undefined && <NavItemBadge>{badge}</NavItemBadge>}
            </>
          )}
        </Slot.Slottable>
      </StyledNavItemSlot>
    );
  }

  return (
    <StyledNavItem aria-current={current} {...props}>
      {icon}
      <NavItemLabel>{children}</NavItemLabel>
      {badge !== undefined && <NavItemBadge>{badge}</NavItemBadge>}
    </StyledNavItem>
  );
}
