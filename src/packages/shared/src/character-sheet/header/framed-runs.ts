import type { HeaderBlock, Slug } from '@lorewyrm/plugin-api';

export type BlockRun = { key: string; blocks: HeaderBlock[]; isFramed: boolean };

export const keyOfBlock = (block: HeaderBlock) => ('part' in block ? `part ${block.part}` : `section ${block.section}`);

// Why: a frame is named by its place, so that a section which appears in it does not mount the others again.
export function framedRuns(blocks: readonly HeaderBlock[], framed: ReadonlySet<Slug>): BlockRun[] {
  return blocks.reduce<BlockRun[]>((runs, block) => {
    const last = runs.at(-1);
    if (!('section' in block) || !framed.has(block.section)) {
      return [...runs, { key: keyOfBlock(block), blocks: [block], isFramed: false }];
    }
    if (last?.isFramed) {
      return [...runs.slice(0, -1), { ...last, blocks: [...last.blocks, block] }];
    }
    const frames = runs.filter(({ isFramed }) => isFramed).length;
    return [...runs, { key: `frame ${frames}`, blocks: [block], isFramed: true }];
  }, []);
}
