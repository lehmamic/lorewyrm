import { useLingui } from '@lingui/react/macro';

import { MarkdownView, PrintCard, PrintCardSize } from '@lorewyrm/design-system';

import type { EntryFact } from '../../compendium/entry-fact';
import { formatModifier } from '../../compendium/format-modifier';
import type { MonsterAbility } from '../../compendium/parse-monster-data';
import { useAbilityNames } from '../../compendium/use-ability-names';
import { plainMarkdown } from '../print-markdown';
import { PrintCardAbilities, PrintCardAbilityName } from './print-card-content.styled';
import { PrintCardFacts } from './print-card-facts';

export type PrintMonsterCardProps = {
  title: string;
  subtitle?: string | null;
  facts: readonly EntryFact[];
  abilities: readonly MonsterAbility[];
  sections: readonly { id: string; label?: string; text: string }[];
  source?: string | null;
};

export function PrintMonsterCard({ title, subtitle, facts, abilities, sections, source }: PrintMonsterCardProps) {
  const { t } = useLingui();
  const names = useAbilityNames();

  return (
    <PrintCard
      title={title}
      size={PrintCardSize.Wide}
      subtitle={subtitle}
      footer={source}
      facts={
        <>
          <PrintCardFacts facts={facts} />
          {abilities.length > 0 && (
            <PrintCardAbilities aria-label={t`Abilities`}>
              {abilities.map(({ key, label, score, modifier, save }) => {
                const saveText = save === null ? null : formatModifier(save);
                return (
                  <li key={key}>
                    <PrintCardAbilityName>{label ?? names[key] ?? key}</PrintCardAbilityName>
                    <span>
                      {score}
                      {modifier !== null && ` (${formatModifier(modifier)})`}
                    </span>
                    {saveText && <span>{t`Save ${saveText}`}</span>}
                  </li>
                );
              })}
            </PrintCardAbilities>
          )}
        </>
      }
    >
      {sections.map(({ id, label, text }) => (
        <div key={id}>
          {label && <h3>{label}</h3>}
          <MarkdownView components={plainMarkdown}>{text}</MarkdownView>
        </div>
      ))}
    </PrintCard>
  );
}
