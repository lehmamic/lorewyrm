import type { HeaderLayout, Slug } from '@lorewyrm/plugin-api';

import type { HeadPart } from './layout-of';

export function filledLayout(
  { rows, compact }: HeaderLayout,
  sections: ReadonlySet<Slug>,
  parts: ReadonlySet<HeadPart>,
): HeaderLayout {
  const filled = rows
    .map(({ columns }) => ({
      columns: columns
        .map((column) => ({
          ...column,
          blocks: column.blocks.filter((block) =>
            'part' in block ? parts.has(block.part) : sections.has(block.section),
          ),
        }))
        .filter(({ blocks }) => blocks.length > 0),
    }))
    .filter(({ columns }) => columns.length > 0);
  const kept = new Set(filled.flatMap(({ columns }) => columns.map(({ id }) => id)));

  return { rows: filled, compact: compact?.filter((id) => kept.has(id)) };
}
