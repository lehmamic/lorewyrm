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
  isWrapping?: boolean;
  className?: string;
};

export function Tag(props: TagProps) {
  const { children, tone = Tone.Neutral, icon, title, isWrapping = false, className, onRemove, removeLabel } = props;

  return (
    <TagRoot $tone={tone} className={className} title={title}>
      {icon}
      <TagLabel $isWrapping={isWrapping}>{children}</TagLabel>
      {onRemove && (
        <TagRemove type="button" aria-label={removeLabel} onClick={onRemove}>
          <X aria-hidden />
        </TagRemove>
      )}
    </TagRoot>
  );
}
