import { useLingui } from '@lingui/react/macro';
import type { ReactNode } from 'react';

import { Badge, Text, TextColor, Tone } from '@lorewyrm/design-system';

import { EntryBadges, EntryCard } from './entry-card.styled';
import type { EntryFact } from './entry-fact';
import { EntryFacts } from './entry-facts';

export type SpellCardProps = {
  subtitle?: string | null;
  facts: readonly EntryFact[];
  isConcentration?: boolean;
  isRitual?: boolean;
  children?: ReactNode;
};

export function SpellCard({ subtitle, facts, isConcentration, isRitual, children }: SpellCardProps) {
  const { t } = useLingui();

  return (
    <EntryCard>
      {subtitle && <Text color={TextColor.Secondary}>{subtitle}</Text>}
      {(isConcentration || isRitual) && (
        <EntryBadges>
          {isConcentration && <Badge tone={Tone.Spell}>{t`Concentration`}</Badge>}
          {isRitual && <Badge tone={Tone.Spell}>{t`Ritual`}</Badge>}
        </EntryBadges>
      )}
      <EntryFacts facts={facts} />
      {children}
    </EntryCard>
  );
}
