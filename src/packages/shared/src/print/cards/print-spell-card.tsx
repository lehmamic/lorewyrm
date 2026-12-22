import { useLingui } from '@lingui/react/macro';

import { MarkdownView, PrintCard } from '@lorewyrm/design-system';

import type { SpellContent } from '../../compendium/use-entry-content';
import { plainMarkdown } from '../print-markdown';
import { PrintCardFacts } from './print-card-facts';
import { useCardParts } from './use-card-parts';

type PrintSpellCardProps = { title: string; content: SpellContent; source: string | null };

export function PrintSpellCard({ title, content, source }: PrintSpellCardProps) {
  const { t } = useLingui();
  const { subtitle, facts, body, isConcentration, isRitual } = content;
  const { parts, bodyRef } = useCardParts(body);
  const total = parts.length;
  const note = [subtitle, isConcentration && t`Concentration`, isRitual && t`Ritual`].filter(Boolean).join(' · ');

  return parts.map((part, index) => {
    const number = index + 1;
    return (
      <PrintCard
        key={number}
        title={title}
        counter={total > 1 ? t`${number}/${total}` : undefined}
        subtitle={index === 0 && note}
        facts={index === 0 && <PrintCardFacts facts={facts} />}
        footer={source}
        bodyRef={bodyRef(index)}
      >
        <MarkdownView components={plainMarkdown}>{part}</MarkdownView>
      </PrintCard>
    );
  });
}
