import { MarkdownText } from '../markdown/markdown-text';
import type { NpcData } from './npc-draft';
import { NpcSectionBlock } from './npc-section-block';
import { useNpcLabels } from './use-npc-labels';

export function NpcSecret({ npc }: { npc: NpcData }) {
  const labels = useNpcLabels();

  return npc.secret ? (
    <NpcSectionBlock title={labels.secret} level={4}>
      <MarkdownText>{npc.secret}</MarkdownText>
    </NpcSectionBlock>
  ) : null;
}
