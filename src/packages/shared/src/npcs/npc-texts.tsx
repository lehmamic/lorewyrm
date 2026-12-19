import { MarkdownText } from '../markdown/markdown-text';
import type { NpcData } from './npc-draft';
import { NpcSectionBlock } from './npc-section-block';
import { npcTextFields } from './npc-text-field';
import { useNpcLabels } from './use-npc-labels';

export function NpcTexts({ npc, isCompact }: { npc: NpcData; isCompact?: boolean }) {
  const labels = useNpcLabels();

  return npcTextFields.map((field) => {
    const text = npc[field];

    return text ? (
      <NpcSectionBlock key={field} title={labels[field]} level={3} isCompact={isCompact}>
        <MarkdownText>{text}</MarkdownText>
      </NpcSectionBlock>
    ) : null;
  });
}
