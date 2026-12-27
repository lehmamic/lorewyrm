import { Fragment, type ReactNode, useRef } from 'react';

import type { HeaderBlock, HeaderLayout, Slug } from '@lorewyrm/plugin-api';

import { arrange, gridOf, oneColumnBelow } from './arrange';
import { filledLayout } from './filled-layout';
import type { HeadPart } from './layout-of';
import { type CellTemplate, HeadAvatar, HeadCell, HeadCover, HeadGrid, HeadRoot, HeadStack } from './sheet-head.styled';
import { useHeadWidth } from './use-head-width';

type SheetHeadProps = {
  layout: HeaderLayout;
  parts: Partial<Record<HeadPart, ReactNode>>;
  sections?: ReadonlyMap<Slug, ReactNode>;
  coverUrl?: string | null;
};

const isAvatar = (block: HeaderBlock) => 'part' in block && block.part === 'avatar';
const keyOf = (block: HeaderBlock) => ('part' in block ? `part ${block.part}` : `section ${block.section}`);

function besideAvatar(blocks: number, isOneColumn: boolean): CellTemplate {
  const areas = Array.from({ length: blocks }, (_, index) =>
    isOneColumn && index > 0 ? `'block${index} block${index}'` : `'avatar block${index}'`,
  );
  return { areas: areas.join(' '), rows: [...areas.slice(1).map(() => 'auto'), '1fr'].join(' ') };
}

export function SheetHead({ layout, parts, sections = new Map(), coverUrl }: SheetHeadProps) {
  const root = useRef<HTMLDivElement>(null);
  const width = useHeadWidth(root);
  const present = new Set((Object.keys(parts) as HeadPart[]).filter((part) => Boolean(parts[part])));
  const rows = arrange(filledLayout(layout, new Set(sections.keys()), present), width);
  const { tracks, cells } = gridOf(rows);
  const isOneColumn = rows.every((row) => row.length === 1);
  const isPhone = width !== null && width < oneColumnBelow;
  const restPlace = (to: number) => {
    if (isPhone) {
      return 'fill';
    }
    return to === tracks.length + 1 ? 'end' : 'start';
  };
  const content = (block: HeaderBlock) => (
    <Fragment key={keyOf(block)}>{'part' in block ? parts[block.part] : sections.get(block.section)}</Fragment>
  );

  return (
    <HeadRoot ref={root}>
      {coverUrl && (
        <HeadCover>
          <img src={coverUrl} alt="" />
        </HeadCover>
      )}
      <HeadGrid $tracks={tracks.map((track) => `minmax(0, ${track}fr)`).join(' ')}>
        {cells.map(({ column, row, from, to }) => {
          const [first, ...others] = column.blocks;
          const hasAvatar = first !== undefined && isAvatar(first);
          const template = hasAvatar && others.length > 0 ? besideAvatar(others.length, isOneColumn) : undefined;
          return (
            <HeadCell
              key={column.id}
              $column={`${from} / ${to}`}
              $row={row}
              $template={template}
              $rests={restPlace(to)}
            >
              {hasAvatar && (
                <HeadAvatar $area={template && 'avatar'} $isOnCover={Boolean(coverUrl) && row === 1}>
                  {parts.avatar}
                </HeadAvatar>
              )}
              {hasAvatar ? (
                others.map((block, index) => (
                  <HeadStack key={keyOf(block)} $area={`block${index}`}>
                    {content(block)}
                  </HeadStack>
                ))
              ) : (
                <HeadStack>{column.blocks.map(content)}</HeadStack>
              )}
            </HeadCell>
          );
        })}
      </HeadGrid>
    </HeadRoot>
  );
}
