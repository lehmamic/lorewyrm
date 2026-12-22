import { X } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';

import { ControlSize } from '../core/control-size';
import { IconButton } from '../core/icon-button';
import { ToolPanelBodyRoot, ToolPanelHeaderRoot, ToolPanelRoot, ToolPanelTitleRoot } from './tool-panel.styled';

export function ToolPanel(props: ComponentProps<'div'>) {
  return <ToolPanelRoot {...props} />;
}

export type ToolPanelHeaderProps = ComponentProps<'header'> & {
  start?: ReactNode;
  actions?: ReactNode;
  closeLabel?: string;
  onClose?: () => void;
};

export function ToolPanelHeader({ start, actions, closeLabel, onClose, children, ...props }: ToolPanelHeaderProps) {
  return (
    <ToolPanelHeaderRoot data-has-start={start ? '' : undefined} {...props}>
      {start}
      {children}
      {actions}
      {closeLabel && onClose && (
        <IconButton
          label={closeLabel}
          icon={<X aria-hidden />}
          size={ControlSize.Small}
          tooltip={false}
          onClick={onClose}
        />
      )}
    </ToolPanelHeaderRoot>
  );
}

export function ToolPanelTitle(props: ComponentProps<'h2'>) {
  return <ToolPanelTitleRoot {...props} />;
}

export function ToolPanelBody(props: ComponentProps<'div'>) {
  return <ToolPanelBodyRoot {...props} />;
}
