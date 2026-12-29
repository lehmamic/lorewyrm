import { useLingui } from '@lingui/react/macro';
import type { ReactNode } from 'react';

import { PluginText } from '../links/plugin-text';
import { HeaderLineText } from '../plugin-display/header-line.styled';
import type { EntryBadge } from './entry-badge';
import { EntryCard } from './entry-card.styled';
import type { EntryFact } from './entry-fact';
import { EntryFacts } from './entry-facts';
import type { EntryScore } from './entry-score';
import { EntryViewBadges } from './entry-view-badges';
import { formatModifier } from './format-modifier';
import {
  AbilityArea,
  AbilityDetail,
  AbilityItem,
  AbilityList,
  AbilityName,
  AbilityScore,
} from './monster-statblock.styled';
import { useAbilityNames } from './use-ability-names';

export type MonsterStatblockProps = {
  subtitle?: string | null;
  facts: readonly EntryFact[];
  badges?: readonly EntryBadge[];
  abilities: readonly EntryScore[];
  language?: string;
  children?: ReactNode;
};

export function MonsterStatblock({
  subtitle,
  facts,
  badges = [],
  abilities,
  language,
  children,
}: MonsterStatblockProps) {
  const { t } = useLingui();
  const names = useAbilityNames();

  return (
    <EntryCard>
      {subtitle && (
        <HeaderLineText>
          <PluginText language={language}>{subtitle}</PluginText>
        </HeaderLineText>
      )}
      <EntryViewBadges badges={badges} />
      <EntryFacts facts={facts} language={language} isLinked />
      {abilities.length > 0 && (
        <AbilityArea>
          <AbilityList aria-label={t`Abilities`}>
            {abilities.map(({ key, label, score, modifier, save }) => {
              const saveText = save === null ? null : formatModifier(save);

              return (
                <AbilityItem key={key}>
                  <AbilityName>{label ?? names[key] ?? key}</AbilityName>
                  <AbilityScore>
                    {score}
                    {modifier !== null && ` (${formatModifier(modifier)})`}
                  </AbilityScore>
                  {saveText && <AbilityDetail>{t`Save ${saveText}`}</AbilityDetail>}
                </AbilityItem>
              );
            })}
          </AbilityList>
        </AbilityArea>
      )}
      {children}
    </EntryCard>
  );
}
