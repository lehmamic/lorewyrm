import { styled } from 'next-yak';

export const IssueList = styled.ul`
  margin: 0;
  padding-left: var(--space-5);
`;

export const SaveText = styled.p<{ $hasFailed: boolean }>`
  margin: 0;
  min-height: var(--space-5);
  color: ${({ $hasFailed }) => ($hasFailed ? 'var(--danger)' : 'var(--muted)')};
  font-size: var(--font-size-sm);
`;

export const RunnerLayout = styled.div`
  display: grid;
  grid-template-columns: minmax(0, calc(var(--space-12) * 14)) minmax(calc(var(--space-12) * 5), 1fr);
  align-items: start;
  gap: var(--space-5);

  @media (max-width: 1180px) {
    grid-template-columns: minmax(0, 1fr);
  }
`;
