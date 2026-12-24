import { styled } from 'next-yak';

export const PrintPageRoot = styled.section<{ $width: number; $height: number }>`
  --print-unit: calc(var(--print-sheet-width) / ${({ $width }) => $width});

  position: relative;
  width: var(--print-sheet-width);
  height: calc(var(--print-unit) * ${({ $height }) => $height});
  overflow: hidden;
  background: var(--print-paper);
  color: var(--print-ink);
  font-size: calc(var(--print-unit) * 8);
  line-height: var(--line-height-tight);
  break-inside: avoid;

  & ~ & {
    break-before: page;
  }

  @media screen {
    margin-bottom: var(--space-6);
    box-shadow: var(--shadow-md);
  }
`;
