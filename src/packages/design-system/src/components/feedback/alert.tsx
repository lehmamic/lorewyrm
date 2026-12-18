import type { HTMLAttributes, ReactNode, Ref } from 'react';

import { Tone } from '../core/tone';
import { AlertAction, AlertBody, AlertDescription, AlertIcon, AlertTitle, StyledAlert } from './alert.styled';
import { ToneIcon } from './tone-icon';

type AlertProps = Omit<HTMLAttributes<HTMLDivElement>, 'title'> & {
  tone?: Tone;
  title?: ReactNode;
  description?: ReactNode;
  icon?: ReactNode | false;
  action?: ReactNode;
  ref?: Ref<HTMLDivElement>;
};

export function Alert({ tone = Tone.Info, title, description, icon, action, role, children, ...props }: AlertProps) {
  const isUrgent = tone === Tone.Danger || tone === Tone.Warning;

  return (
    <StyledAlert $tone={tone} role={role ?? (isUrgent ? 'alert' : 'status')} {...props}>
      {icon !== false && <AlertIcon $tone={tone}>{icon ?? <ToneIcon tone={tone} />}</AlertIcon>}
      <AlertBody>
        {title && <AlertTitle $tone={tone}>{title}</AlertTitle>}
        {description && <AlertDescription>{description}</AlertDescription>}
        {children}
      </AlertBody>
      {action && <AlertAction>{action}</AlertAction>}
    </StyledAlert>
  );
}
