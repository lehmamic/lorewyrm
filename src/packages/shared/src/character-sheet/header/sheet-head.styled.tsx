import { css, styled } from 'next-yak';

import { Text } from '@lorewyrm/design-system';

export const HeadRoot = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;

  @media (pointer: coarse) {
    & button {
      min-width: calc(var(--space-12) - var(--space-1));
      min-height: calc(var(--space-12) - var(--space-1));
    }
  }
`;

export const HeadCover = styled.div`
  height: calc(var(--space-12) * 2);
  margin: var(--sheet-bleed, 0);
  overflow: hidden;
  border-radius: var(--sheet-inset-radius, var(--radius-lg));
  background: var(--surface-3);

  & > img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
`;

export const HeadGrid = styled.div<{ $tracks: string }>`
  display: grid;
  grid-template-columns: ${({ $tracks }) => $tracks};
  row-gap: var(--space-4);
  margin-inline: calc(var(--space-2) * -1);
`;

export type CellTemplate = { areas: string; rows: string };

type HeadCellProps = { $column: string; $row: number; $template?: CellTemplate; $rests: 'start' | 'end' | 'fill' };

export const HeadCell = styled.div<HeadCellProps>`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: ${({ $template }) => $template?.rows ?? '1fr'};
  grid-template-areas: ${({ $template }) => $template?.areas ?? 'none'};
  grid-column: ${({ $column }) => $column};
  grid-row: ${({ $row }) => $row};
  gap: var(--space-4);
  min-width: 0;
  padding-inline: var(--space-2);
  overflow-wrap: anywhere;
  --rest-justify: ${({ $rests }) => ($rests === 'end' ? 'flex-end' : 'flex-start')};
  --rest-grow: ${({ $rests }) => ($rests === 'fill' ? 1 : 0)};

  ${({ $template }) =>
    $template &&
    css`
      grid-template-columns: auto minmax(0, 1fr);
    `}
`;

export const HeadAvatar = styled.div<{ $area?: string; $isOnCover: boolean }>`
  grid-area: ${({ $area }) => $area ?? 'auto'};
  align-self: start;
  justify-self: start;

  ${({ $isOnCover }) =>
    $isOnCover &&
    css`
      position: relative;
      margin-top: calc(var(--space-12) * -1);
      border-radius: var(--radius-full);
      background: var(--sheet-surface, var(--bg));
      box-shadow: 0 0 0 var(--space-1) var(--sheet-surface, var(--bg));
    `}
`;

export const HeadStack = styled.div<{ $area?: string }>`
  grid-area: ${({ $area }) => $area ?? 'auto'};
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;

  & > :last-child {
    flex-grow: 1;
  }
`;

export const IdentityRoot = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
  overflow-wrap: anywhere;
`;

export const IdentityText = styled(Text)`
  @media (pointer: coarse) {
    line-height: calc(var(--space-12) - var(--space-1));
  }
`;
