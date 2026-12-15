import { Children, type ReactNode } from 'react';

import { AvatarFallback, AvatarGroupRoot, AvatarImage, AvatarRoot } from './avatar.styled';
import { AvatarSize } from './avatar-size';
import { Tone } from './tone';
import { VisuallyHidden } from './visually-hidden';

const avatarTones: Tone[] = [
  Tone.Accent,
  Tone.Brand,
  Tone.Spell,
  Tone.World,
  Tone.Npc,
  Tone.Rule,
  Tone.Item,
  Tone.Monster,
  Tone.Dm,
  Tone.Success,
];

export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);

  if (words.length === 0) {
    return '';
  }

  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }

  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

export function toneOf(name: string): Tone {
  let hash = 0;

  for (const character of name) {
    hash = (hash * 31 + character.charCodeAt(0)) | 0;
  }

  return avatarTones[Math.abs(hash) % avatarTones.length];
}

export type AvatarProps = {
  name: string;
  src?: string;
  alt?: string;
  size?: AvatarSize;
  tone?: Tone;
  className?: string;
};

export function Avatar({ name, src, alt, size = AvatarSize.Small, tone, className }: AvatarProps) {
  const label = alt ?? name;
  const decorative = label === '';

  return (
    <AvatarRoot $size={size} className={className} aria-hidden={decorative || undefined}>
      {src && <AvatarImage src={src} alt={label} />}
      <AvatarFallback $tone={tone ?? toneOf(name)} delayMs={src ? 400 : undefined}>
        <span aria-hidden translate="no">
          {initialsOf(name)}
        </span>
        {!decorative && <VisuallyHidden>{label}</VisuallyHidden>}
      </AvatarFallback>
    </AvatarRoot>
  );
}

export type AvatarGroupProps = {
  children: ReactNode;
  max?: number;
  size?: AvatarSize;
  overflowLabel?: (hiddenCount: number) => string;
  className?: string;
};

export function AvatarGroup({ children, max, size = AvatarSize.Small, overflowLabel, className }: AvatarGroupProps) {
  const items = Children.toArray(children);
  const visible = max === undefined ? items : items.slice(0, max);
  const hidden = items.length - visible.length;

  return (
    <AvatarGroupRoot className={className}>
      {visible}
      {hidden > 0 && (
        <AvatarRoot $size={size}>
          <AvatarFallback $tone={Tone.Neutral}>
            <span aria-hidden>+{hidden}</span>
            {overflowLabel && <VisuallyHidden>{overflowLabel(hidden)}</VisuallyHidden>}
          </AvatarFallback>
        </AvatarRoot>
      )}
    </AvatarGroupRoot>
  );
}
