import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from 'react';

import { Tooltip } from '../overlays/tooltip';
import { ToolRailButtonRoot, ToolRailRoot } from './tool-rail.styled';

export type ToolRailProps = ComponentProps<'nav'> & { label: string };

export function ToolRail({ label, ...props }: ToolRailProps) {
  return <ToolRailRoot data-tool-rail="" aria-label={label} {...props} />;
}

export type ToolRailButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'aria-label'> & {
  label: string;
  icon: ReactNode;
  active?: boolean;
  tooltipSide?: ComponentProps<typeof Tooltip>['side'];
  shortcut?: string;
};

export function ToolRailButton({
  label,
  icon,
  active = false,
  tooltipSide = 'left',
  shortcut,
  ...props
}: ToolRailButtonProps) {
  return (
    <Tooltip content={label} shortcut={shortcut} side={tooltipSide}>
      <ToolRailButtonRoot
        type="button"
        aria-label={label}
        data-active={active ? '' : undefined}
        {...props}
        aria-describedby={props['aria-describedby']}
      >
        {icon}
      </ToolRailButtonRoot>
    </Tooltip>
  );
}
