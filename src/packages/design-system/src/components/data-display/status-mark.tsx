import { X } from 'lucide-react';
import type { ReactNode, Ref } from 'react';

import { Tone } from '../core/tone';
import {
  StatusMarkButton,
  StatusMarkGroup,
  StatusMarkLabel,
  StatusMarkRemove,
  StatusMarkRoot,
} from './status-mark.styled';

type ClickableProps = { onClick: () => void; actionLabel: string } | { onClick?: undefined; actionLabel?: undefined };

type RemovableProps =
  | { onRemove: () => void; removeLabel: string; removeRef?: Ref<HTMLButtonElement> }
  | { onRemove?: undefined; removeLabel?: undefined; removeRef?: undefined };

export type StatusMarkProps = ClickableProps &
  RemovableProps & {
    icon: ReactNode;
    children: ReactNode;
    tone?: Tone;
    className?: string;
  };

export function StatusMark({
  icon,
  children,
  tone = Tone.Neutral,
  className,
  onClick,
  actionLabel,
  onRemove,
  removeLabel,
  removeRef,
}: StatusMarkProps) {
  const content = (
    <>
      {icon}
      <StatusMarkLabel>{children}</StatusMarkLabel>
    </>
  );
  const mark = onClick ? (
    <StatusMarkButton type="button" $tone={tone} className={className} aria-label={actionLabel} onClick={onClick}>
      {content}
    </StatusMarkButton>
  ) : (
    <StatusMarkRoot $tone={tone} className={className}>
      {content}
    </StatusMarkRoot>
  );

  return onRemove ? (
    <StatusMarkGroup>
      {mark}
      <StatusMarkRemove ref={removeRef} type="button" $tone={tone} aria-label={removeLabel} onClick={onRemove}>
        <X aria-hidden />
      </StatusMarkRemove>
    </StatusMarkGroup>
  ) : (
    mark
  );
}
