import { useLingui } from '@lingui/react/macro';

import { MarkdownView, PrintCard, PrintCardSize } from '@lorewyrm/design-system';

import type { EntryBadge } from '../../compendium/entry-badge';
import type { EntryFact } from '../../compendium/entry-fact';
import type { EntryScore } from '../../compendium/entry-score';
import { formatModifier } from '../../compendium/format-modifier';
import { useAbilityNames } from '../../compendium/use-ability-names';
import { plainMarkdown } from '../print-markdown';
import { PrintSectionHeading } from '../print-section-heading.styled';
import { PrintCardAbilities, PrintCardAbilityName } from './print-card-content.styled';
import { PrintCardFacts } from './print-card-facts';
import { printCardNote } from './print-card-note';

export type PrintMonsterCardProps = {
  title: string;
  subtitle?: string | null;
  badges?: readonly EntryBadge[];
  facts: readonly EntryFact[];
  abilities: readonly EntryScore[];
  sections: readonly { id: string; label?: string; text: string }[];
  source?: string | null;
};

export function PrintMonsterCard({
  title,
  subtitle,
  badges = [],
  facts,
  abilities,
  sections,
  source,
}: PrintMonsterCardProps) {
  const { t } = useLingui();
  const names = useAbilityNames();

  return (
    <PrintCard
      title={title}
      size={PrintCardSize.Wide}
      subtitle={printCardNote(subtitle, badges)}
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
          {label && <PrintSectionHeading>{label}</PrintSectionHeading>}
          <MarkdownView components={plainMarkdown}>{text}</MarkdownView>
        </div>
      ))}
    </PrintCard>
  );
}
