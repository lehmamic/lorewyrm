import { styled } from 'next-yak';

import type { balancedColumns } from './balanced-columns';

type Layouts = { $layouts: readonly ReturnType<typeof balancedColumns>[] };

export const CardGridContainer = styled.div`
  container: cards / inline-size;
  min-width: 0;
`;

export const CardGrid = styled.div<Layouts>`
  --columns-1: ${({ $layouts }) => $layouts[0]!.columns};
  --last-1: ${({ $layouts }) => ($layouts[0]!.isLastWide ? '1 / -1' : 'auto')};
  --columns-2: ${({ $layouts }) => $layouts[1]!.columns};
  --last-2: ${({ $layouts }) => ($layouts[1]!.isLastWide ? '1 / -1' : 'auto')};
  --columns-3: ${({ $layouts }) => $layouts[2]!.columns};
  --last-3: ${({ $layouts }) => ($layouts[2]!.isLastWide ? '1 / -1' : 'auto')};
  --columns-4: ${({ $layouts }) => $layouts[3]!.columns};
  --last-4: ${({ $layouts }) => ($layouts[3]!.isLastWide ? '1 / -1' : 'auto')};
  --columns-5: ${({ $layouts }) => $layouts[4]!.columns};
  --last-5: ${({ $layouts }) => ($layouts[4]!.isLastWide ? '1 / -1' : 'auto')};
  --columns-6: ${({ $layouts }) => $layouts[5]!.columns};
  --last-6: ${({ $layouts }) => ($layouts[5]!.isLastWide ? '1 / -1' : 'auto')};
  --columns-7: ${({ $layouts }) => $layouts[6]!.columns};
  --last-7: ${({ $layouts }) => ($layouts[6]!.isLastWide ? '1 / -1' : 'auto')};
  --columns-8: ${({ $layouts }) => $layouts[7]!.columns};
  --last-8: ${({ $layouts }) => ($layouts[7]!.isLastWide ? '1 / -1' : 'auto')};
  --columns: var(--columns-1);
  --last: var(--last-1);

  display: grid;
  grid-auto-rows: 1fr;
  grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
  gap: var(--space-2);

  & > * {
    container: card / inline-size;
  }

  & > :last-child {
    grid-column: var(--last);
  }

  @container cards (min-width: 208px) {
    --columns: var(--columns-2);
    --last: var(--last-2);
  }

  @container cards (min-width: 316px) {
    --columns: var(--columns-3);
    --last: var(--last-3);
  }

  @container cards (min-width: 424px) {
    --columns: var(--columns-4);
    --last: var(--last-4);
  }

  @container cards (min-width: 532px) {
    --columns: var(--columns-5);
    --last: var(--last-5);
  }

  @container cards (min-width: 640px) {
    --columns: var(--columns-6);
    --last: var(--last-6);
  }

  @container cards (min-width: 748px) {
    --columns: var(--columns-7);
    --last: var(--last-7);
  }

  @container cards (min-width: 856px) {
    --columns: var(--columns-8);
    --last: var(--last-8);
  }
`;
