import type { ReactNode } from 'react';

import { HeaderLineText } from '../plugin-display/header-line.styled';
import type { EntryBadge } from './entry-badge';
import { EntryCard } from './entry-card.styled';
import type { EntryFact } from './entry-fact';
import { EntryFacts } from './entry-facts';
import { EntryViewBadges } from './entry-view-badges';

export type SpellCardProps = {
  subtitle?: string | null;
  facts: readonly EntryFact[];
  badges?: readonly EntryBadge[];
  language?: string;
  isLinked?: boolean;
  children?: ReactNode;
};

export function SpellCard({ subtitle, facts, badges = [], language, isLinked, children }: SpellCardProps) {
  return (
    <EntryCard>
      {subtitle && <HeaderLineText>{subtitle}</HeaderLineText>}
      <EntryViewBadges badges={badges} />
      <EntryFacts facts={facts} language={language} isLinked={isLinked} />
      {children}
    </EntryCard>
  );
}
