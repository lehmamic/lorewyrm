import { css, styled } from 'next-yak';
import { DropdownMenu } from 'radix-ui';

import { groupLabel, listItem, popoverSurface, separatorLine } from '../../styles/surface';

const menuSurface = css`
  ${popoverSurface};
  min-width: var(--popover-min-width);
  max-height: var(--radix-dropdown-menu-content-available-height);
  padding: var(--space-1);
  overflow-y: auto;
`;

const destructiveItem = css`
  color: var(--danger);

  & > svg {
    color: var(--danger);
  }

  &[data-highlighted] {
    background: var(--danger-soft);
    color: var(--danger);
  }
`;

export const MenuContent = styled(DropdownMenu.Content)`
  ${menuSurface};
`;

export const MenuSubContent = styled(DropdownMenu.SubContent)`
  ${menuSurface};
`;

export const MenuItem = styled(DropdownMenu.Item)<{ $destructive?: boolean }>`
  ${listItem};

  &,
  &:hover {
    text-decoration: none;
  }

  ${({ $destructive }) => $destructive && destructiveItem}
`;

export const MenuCheckboxItem = styled(DropdownMenu.CheckboxItem)`
  ${listItem};
  padding-left: var(--space-8);
`;

export const MenuRadioItem = styled(DropdownMenu.RadioItem)`
  ${listItem};
  padding-left: var(--space-8);
`;

export const MenuSubTrigger = styled(DropdownMenu.SubTrigger)`
  ${listItem};

  &[data-state='open'] {
    background: var(--hover);
    color: var(--text);
  }

  & > svg:last-child {
    margin-left: auto;
  }
`;

export const MenuIndicator = styled.span`
  position: absolute;
  left: var(--space-2-5);
  display: inline-grid;
  place-items: center;
  width: var(--icon-size-sm);
  height: var(--icon-size-sm);
  color: var(--accent-text);

  & svg {
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
  }
`;

export const MenuRadioDot = styled.span`
  display: block;
  width: var(--space-1-5);
  height: var(--space-1-5);
  border-radius: var(--radius-full);
  background: currentColor;
`;

export const MenuLabel = styled(DropdownMenu.Label)`
  ${groupLabel};
`;

export const MenuSeparator = styled(DropdownMenu.Separator)`
  ${separatorLine};
`;

export const MenuItemLabel = styled.span`
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const MenuShortcut = styled.span`
  flex: none;
  margin-left: auto;
  padding-left: var(--space-4);
  color: var(--muted);
  font-size: var(--font-size-xs);
  letter-spacing: var(--tracking-wide);
  font-variant-numeric: tabular-nums;
`;
