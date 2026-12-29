import { MarkdownText } from '../markdown/markdown-text';
import type { NpcData } from './npc-draft';
import { NpcSectionBlock } from './npc-section-block';
import { npcTextFields } from './npc-text-field';
import { useNpcLabels } from './use-npc-labels';

export function NpcTexts({ npc, isCompact, lang }: { npc: NpcData; isCompact?: boolean; lang?: string }) {
  const labels = useNpcLabels();

  return npcTextFields.map((field) => {
    const text = npc[field];

    return text ? (
      <NpcSectionBlock key={field} title={labels[field]} level={3} isCompact={isCompact}>
        <div lang={lang}>
          <MarkdownText>{text}</MarkdownText>
        </div>
      </NpcSectionBlock>
    ) : null;
  });
}
