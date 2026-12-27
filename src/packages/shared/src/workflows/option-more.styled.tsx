import { styled } from 'next-yak';

export const MorePanel = styled.div`
  display: flex;
  flex-direction: column;
  align-self: stretch;
  gap: var(--space-2);
  min-width: 0;
  color: var(--text);
  font-size: var(--font-size-sm);
  overflow-wrap: anywhere;

  &[hidden] {
    display: none;
  }
`;
