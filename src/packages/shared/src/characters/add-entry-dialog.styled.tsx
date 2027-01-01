import { styled } from 'next-yak';

export const EntrySectionGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);

  &:not(:first-child) {
    margin-top: var(--space-2);
  }
`;

export const WayTermsPanel = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;
  padding: var(--space-4);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
`;
