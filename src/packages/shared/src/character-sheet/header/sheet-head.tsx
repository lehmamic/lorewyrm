import { Fragment, type ReactNode, useRef } from 'react';

import type { HeaderBlock, HeaderLayout, Slug } from '@lorewyrm/plugin-api';

import { arrange, gridOf, oneColumnBelow } from './arrange';
import { filledLayout } from './filled-layout';
import { type BlockRun, framedRuns, keyOfBlock } from './framed-runs';
import { HeadFrame } from './head-frame.styled';
import type { HeadPart } from './layout-of';
import { type CellTemplate, HeadAvatar, HeadCell, HeadCover, HeadGrid, HeadRoot, HeadStack } from './sheet-head.styled';
import { useHeadWidth } from './use-head-width';

type SheetHeadProps = {
  layout: HeaderLayout;
  parts: Partial<Record<HeadPart, ReactNode>>;
  sections?: ReadonlyMap<Slug, ReactNode>;
  framed?: ReadonlySet<Slug>;
  coverUrl?: string | null;
};

const isAvatar = (block: HeaderBlock) => 'part' in block && block.part === 'avatar';

function besideAvatar(blocks: number, isOneColumn: boolean): CellTemplate {
  const areas = Array.from({ length: blocks }, (_, index) =>
    isOneColumn && index > 0 ? `'block${index} block${index}'` : `'avatar block${index}'`,
  );
  return { areas: areas.join(' '), rows: [...areas.slice(1).map(() => 'auto'), '1fr'].join(' ') };
}

const nothingFramed: ReadonlySet<Slug> = new Set();

export function SheetHead({ layout, parts, sections = new Map(), framed = nothingFramed, coverUrl }: SheetHeadProps) {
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
  const content = ({ key, blocks, isFramed }: BlockRun) => {
    const drawn = blocks.map((block) => (
      <Fragment key={keyOfBlock(block)}>{'part' in block ? parts[block.part] : sections.get(block.section)}</Fragment>
    ));
    return isFramed ? <HeadFrame key={key}>{drawn}</HeadFrame> : <Fragment key={key}>{drawn}</Fragment>;
  };

  return (
    <HeadRoot ref={root}>
      {coverUrl && (
        <HeadCover>
          <img src={coverUrl} alt="" />
        </HeadCover>
      )}
      <HeadGrid $tracks={tracks.map((track) => `minmax(0, ${track}fr)`).join(' ')}>
        {cells.map(({ column, row, from, to }) => {
          const [first, ...rest] = column.blocks;
          const hasAvatar = first !== undefined && isAvatar(first);
          const others = framedRuns(hasAvatar ? rest : column.blocks, framed);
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
                others.map((run, index) => (
                  <HeadStack key={run.key} $area={`block${index}`}>
                    {content(run)}
                  </HeadStack>
                ))
              ) : (
                <HeadStack>{others.map(content)}</HeadStack>
              )}
            </HeadCell>
          );
        })}
      </HeadGrid>
    </HeadRoot>
  );
}
