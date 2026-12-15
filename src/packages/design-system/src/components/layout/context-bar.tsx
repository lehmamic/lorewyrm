import type { ComponentProps } from 'react';

import {
  ContextBarActionsRoot,
  ContextBarContentRoot,
  ContextBarLabelRoot,
  ContextBarRoot,
} from './context-bar.styled';

export type ContextBarProps = ComponentProps<'div'> & {
  label: string;
};

export function ContextBar({ label, ...props }: ContextBarProps) {
  return <ContextBarRoot role="region" aria-label={label} {...props} />;
}

export function ContextBarLabel(props: ComponentProps<'span'>) {
  return <ContextBarLabelRoot {...props} />;
}

export function ContextBarContent(props: ComponentProps<'div'>) {
  return <ContextBarContentRoot {...props} />;
}

export function ContextBarActions(props: ComponentProps<'div'>) {
  return <ContextBarActionsRoot {...props} />;
}
