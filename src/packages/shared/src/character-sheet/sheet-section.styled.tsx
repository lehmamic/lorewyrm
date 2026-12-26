import { css, styled } from 'next-yak';

import type { SheetSection } from '@lorewyrm/plugin-api';

type SheetLayout = NonNullable<SheetSection['layout']> | 'stacks';

export const SectionRoot = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
`;

export const SectionFields = styled.div<{ $layout: SheetLayout; $isDense: boolean }>`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-3);

  ${({ $layout }) =>
    $layout === 'grid' &&
    css`
      grid-template-columns: repeat(auto-fill, minmax(min(100%, calc(var(--space-12) * 2.5)), 1fr));
    `}

  ${({ $layout }) =>
    $layout === 'columns' &&
    css`
      grid-template-columns: repeat(auto-fit, minmax(min(100%, calc(var(--space-12) * 5)), 1fr));
      align-items: start;
    `}

  ${({ $layout }) =>
    $layout === 'stacks' &&
    css`
      grid-template-columns: repeat(auto-fit, minmax(min(100%, calc(var(--space-12) * 3.25)), 1fr));
      align-items: start;
    `}

  ${({ $layout, $isDense }) =>
    $layout === 'stacks' &&
    !$isDense &&
    css`
      @media (pointer: fine) {
        grid-template-columns: repeat(auto-fit, minmax(min(100%, calc(var(--space-12) * 5)), 1fr));
      }
    `}

  ${({ $isDense }) =>
    $isDense &&
    css`
      gap: var(--space-2);
    `}

  ${({ $layout, $isDense }) =>
    $isDense &&
    $layout === 'grid' &&
    css`
      grid-template-columns: repeat(auto-fill, minmax(min(100%, calc(var(--space-12) * 1.75)), 1fr));
    `}
`;

export const FieldStack = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
`;

export const RowStack = styled.div`
  display: flex;
  flex-direction: column;
  min-width: 0;

  & > dl + dl {
    border-top: var(--border-width) solid var(--divider);
  }

  & > * + div,
  & > div + * {
    margin-top: var(--space-3);
  }
`;
