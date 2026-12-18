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
