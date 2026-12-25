import type { ReactNode } from 'react';

import { Tone } from '../core/tone';
import { StatusMarkButton, StatusMarkLabel, StatusMarkRoot } from './status-mark.styled';

type ClickableProps = { onClick: () => void; actionLabel: string } | { onClick?: undefined; actionLabel?: undefined };

export type StatusMarkProps = ClickableProps & {
  icon: ReactNode;
  children: ReactNode;
  tone?: Tone;
  className?: string;
};

export function StatusMark({ icon, children, tone = Tone.Neutral, className, onClick, actionLabel }: StatusMarkProps) {
  const content = (
    <>
      {icon}
      <StatusMarkLabel>{children}</StatusMarkLabel>
    </>
  );

  return onClick ? (
    <StatusMarkButton type="button" $tone={tone} className={className} aria-label={actionLabel} onClick={onClick}>
      {content}
    </StatusMarkButton>
  ) : (
    <StatusMarkRoot $tone={tone} className={className}>
      {content}
    </StatusMarkRoot>
  );
}
