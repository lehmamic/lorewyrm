import { styled } from 'next-yak';

export const PrintPageRoot = styled.section<{ $text: number; $x: number; $y: number }>`
  --print-unit: ${({ $text }) => `${$text}mm`};
  --print-unit-x: ${({ $x }) => `${$x}mm`};
  --print-unit-y: ${({ $y }) => `${$y}mm`};

  display: flex;
  flex-direction: column;
  width: var(--print-sheet-width);
  height: var(--print-page-height);
  overflow: hidden;
  background: var(--print-paper);
  color: var(--print-ink);
  font-size: max(var(--print-font-size-min), calc(var(--print-unit) * 8));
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

export const PrintPageBody = styled.div`
  position: relative;
  flex: 1;
  min-height: 0;
`;

export const PrintPageFooter = styled.div`
  display: flow-root;
  flex: none;
`;
