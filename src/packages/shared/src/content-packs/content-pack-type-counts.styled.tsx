import { styled } from 'next-yak';

// Why: the numeric cell does not wrap, and a narrow table would put every type on a line of its own.
export const TypeCountList = styled.ul`
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  min-width: calc(var(--space-12) * 5);
  gap: var(--space-1) var(--space-3);
  margin: var(--space-1) 0 0;
  padding: 0;
  list-style: none;
  white-space: normal;
  color: var(--muted);
  font-size: var(--font-size-xs);
`;

export const TypeCount = styled.li`
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  white-space: nowrap;

  & svg {
    flex-shrink: 0;
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
  }
`;
