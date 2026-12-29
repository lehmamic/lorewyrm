import { styled } from 'next-yak';

export const EmptyStateRoot = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-1-5);
  padding: var(--space-9) var(--space-4);
  border: var(--border-width) dashed var(--border-strong);
  border-radius: var(--radius-lg);
  color: var(--text);
  text-align: center;
`;

export const EmptyStateIcon = styled.span`
  display: grid;
  place-items: center;
  margin-bottom: var(--space-1);
  color: var(--muted);

  & svg {
    width: var(--icon-size-lg);
    height: var(--icon-size-lg);
  }
`;

export const EmptyStateTitle = styled.div`
  margin: 0;
  font-size: var(--font-size-base);
  font-weight: var(--font-weight-semibold);
  text-wrap: balance;
`;

export const EmptyStateDescription = styled.p`
  max-width: var(--measure-prose);
  margin: 0;
  color: var(--muted);
  font-size: var(--font-size-sm);
  text-wrap: pretty;
`;

export const EmptyStateAction = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--space-2);
  margin-top: var(--space-2-5);
`;
