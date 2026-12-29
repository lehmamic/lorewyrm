import { ArticleMarkdown } from '../articles/article-markdown';
import type { NpcData } from './npc-draft';
import { NpcSectionBlock } from './npc-section-block';
import { npcSecretFields } from './npc-text-field';
import { useNpcLabels } from './use-npc-labels';

export function NpcSecretTexts({ npc, language }: { npc: NpcData; language: string | null | undefined }) {
  const labels = useNpcLabels();

  return npcSecretFields.map((field) => {
    const text = npc[field];

    return text ? (
      <NpcSectionBlock key={field} title={labels[field]} level={4}>
        <ArticleMarkdown language={language}>{text}</ArticleMarkdown>
      </NpcSectionBlock>
    ) : null;
  });
}
