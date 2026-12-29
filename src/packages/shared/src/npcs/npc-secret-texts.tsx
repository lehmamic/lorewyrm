import { MarkdownText } from '../markdown/markdown-text';
import type { NpcData } from './npc-draft';
import { NpcSectionBlock } from './npc-section-block';
import { npcSecretFields } from './npc-text-field';
import { useNpcLabels } from './use-npc-labels';

export function NpcSecretTexts({ npc, lang }: { npc: NpcData; lang?: string }) {
  const labels = useNpcLabels();

  return npcSecretFields.map((field) => {
    const text = npc[field];

    return text ? (
      <NpcSectionBlock key={field} title={labels[field]} level={4}>
        <div lang={lang}>
          <MarkdownText>{text}</MarkdownText>
        </div>
      </NpcSectionBlock>
    ) : null;
  });
}
