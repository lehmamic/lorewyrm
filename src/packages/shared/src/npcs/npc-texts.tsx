import { ArticleMarkdown } from '../articles/article-markdown';
import type { NpcData } from './npc-draft';
import { NpcSectionBlock } from './npc-section-block';
import { npcTextFields } from './npc-text-field';
import { useNpcLabels } from './use-npc-labels';

export function NpcTexts({
  npc,
  isCompact,
  language,
}: {
  npc: NpcData;
  isCompact?: boolean;
  language: string | null | undefined;
}) {
  const labels = useNpcLabels();

  return npcTextFields.map((field) => {
    const text = npc[field];

    return text ? (
      <NpcSectionBlock key={field} title={labels[field]} level={3} isCompact={isCompact}>
        <ArticleMarkdown language={language}>{text}</ArticleMarkdown>
      </NpcSectionBlock>
    ) : null;
  });
}
