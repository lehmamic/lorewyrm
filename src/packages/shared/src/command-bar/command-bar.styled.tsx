import { styled } from 'next-yak';

export const CommandBarMode = styled.span`
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: var(--space-1);
  max-width: 50%;
`;

export const CommandBarNotice = styled.p`
  margin: 0;
  padding: var(--space-2) var(--space-4);
  border-top: var(--border-width) solid var(--border);
  color: var(--text-2);
  font-size: var(--font-size-xs);
`;
