import { styled } from 'next-yak';

export const StyledKbd = styled.kbd`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: var(--space-5);
  height: var(--space-5);
  padding: 0 var(--space-1);
  border: var(--border-width) solid var(--border);
  border-bottom-width: calc(var(--border-width) * 2);
  border-radius: var(--radius-xs);
  background: var(--surface-2);
  color: var(--muted);
  font-family: var(--font-sans);
  font-size: var(--font-size-2xs);
  font-weight: var(--font-weight-semibold);
  line-height: 1;
  white-space: nowrap;
`;

export const KbdGroup = styled.span`
  display: inline-flex;
  align-items: center;
  gap: var(--space-0-5);
`;
