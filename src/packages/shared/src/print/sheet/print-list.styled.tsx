import { css, styled } from 'next-yak';

export const PrintListRoot = styled.ul<{ $columns: number }>`
  flex: 1;
  min-height: 0;
  margin: calc(var(--print-unit) * 3) calc(var(--print-unit) * 5);
  padding: 0;
  overflow: hidden;
  columns: ${({ $columns }) => $columns};
  column-fill: auto;
  column-gap: calc(var(--print-unit) * 10);
  list-style: none;
  font-size: calc(var(--print-unit) * 7.5);
  line-height: var(--line-height-tight);

  ${({ $columns }) =>
    $columns > 1 &&
    css`
      background: linear-gradient(var(--print-divider), var(--print-divider)) center / calc(var(--print-unit) * 0.5)
        100% no-repeat;
    `}
`;

export const PrintListItemRoot = styled.li`
  padding-bottom: calc(var(--print-unit) * 1.5);
  break-inside: avoid;
  overflow-wrap: anywhere;
`;

export const PrintListReference = styled.li`
  overflow: hidden;
  color: var(--print-ink-muted);
  font-style: italic;
  white-space: nowrap;
`;

export const PrintListMark = styled.span`
  color: var(--print-ink-muted);
`;
