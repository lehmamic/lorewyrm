import { X } from 'lucide-react';
import type { ReactNode } from 'react';

import { Tone } from '../core/tone';
import { TagLabel, TagRemove, TagRoot } from './tag.styled';

type RemovableProps =
  | {
      onRemove: () => void;
      removeLabel: string;
    }
  | {
      onRemove?: undefined;
      removeLabel?: undefined;
    };

export type TagProps = RemovableProps & {
  children: ReactNode;
  tone?: Tone;
  icon?: ReactNode;
  title?: string;
  className?: string;
};

export function Tag({ children, tone = Tone.Neutral, icon, title, className, onRemove, removeLabel }: TagProps) {
  return (
    <TagRoot $tone={tone} className={className} title={title}>
      {icon}
      <TagLabel>{children}</TagLabel>
      {onRemove && (
        <TagRemove type="button" aria-label={removeLabel} onClick={onRemove}>
          <X aria-hidden />
        </TagRemove>
      )}
    </TagRoot>
  );
}
