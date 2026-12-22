import type { ReactNode } from 'react';

import { Heading, HeadingSize } from '@lorewyrm/design-system';

import { NpcSection } from './npc.styled';

export type NpcSectionBlockProps = {
  title: string;
  level: 3 | 4;
  isCompact?: boolean;
  children: ReactNode;
};

export function NpcSectionBlock({ title, level, isCompact = false, children }: NpcSectionBlockProps) {
  return (
    <NpcSection>
      <Heading level={level} size={level === 3 && !isCompact ? HeadingSize.Medium : HeadingSize.Small}>
        {title}
      </Heading>
      {children}
    </NpcSection>
  );
}
