import { styled } from 'next-yak';

export const MarkdownFieldRoot = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-1-5);
  min-width: 0;
`;

export const MarkdownFieldToolbar = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
`;

export const MarkdownFieldHint = styled.span`
  color: var(--muted);
  font-size: var(--font-size-xs);
`;

export const MarkdownFieldPreview = styled.div<{ $minRows: number }>`
  min-height: calc(
    ${({ $minRows }) => $minRows} * var(--font-size-base) * var(--line-height-normal) + var(--space-1-5) * 2 +
      var(--border-width) * 2
  );
  max-height: 60vh;
  overflow: auto;
  padding: var(--space-1-5) var(--space-2-5);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--surface-2);
`;

export const MarkdownFieldEmpty = styled.p`
  margin: 0;
  color: var(--muted);
  font-size: var(--font-size-base);
  line-height: var(--line-height-normal);
`;
