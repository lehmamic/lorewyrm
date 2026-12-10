import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';

import { Tooltip } from '../overlays/tooltip';
import { StyledButton } from './button.styled';
import { ButtonVariant } from './button-variant';
import { ControlSize } from './control-size';

export type IconButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'aria-label'> & {
  label: string;
  icon: ReactNode;
  variant?: ButtonVariant;
  size?: ControlSize;
  tooltip?: boolean;
  shortcut?: string;
  tooltipSide?: 'top' | 'right' | 'bottom' | 'left';
  ref?: Ref<HTMLButtonElement>;
};

export function IconButton({
  label,
  icon,
  variant = ButtonVariant.Ghost,
  size = ControlSize.Medium,
  tooltip = true,
  shortcut,
  tooltipSide,
  type = 'button',
  ...props
}: IconButtonProps) {
  const button = (
    <StyledButton
      $variant={variant}
      $size={size}
      $iconOnly
      type={type}
      aria-label={label}
      {...props}
      aria-describedby={props['aria-describedby']}
    >
      {icon}
    </StyledButton>
  );

  if (!tooltip) {
    return button;
  }

  return (
    <Tooltip content={label} shortcut={shortcut} side={tooltipSide}>
      {button}
    </Tooltip>
  );
}
