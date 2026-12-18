import { styled } from 'next-yak';

export const StatRoot = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-0-5);
  min-width: 0;
  padding: var(--space-2) var(--space-3);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
`;

export const StatLabel = styled.span`
  display: flex;
  align-items: center;
  gap: var(--space-1-5);
  min-width: 0;
  color: var(--muted);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-medium);

  & svg {
    flex: none;
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
  }
`;

export const StatValue = styled.span`
  color: var(--text);
  font-size: var(--font-size-lg);
  font-weight: var(--font-weight-bold);
  font-variant-numeric: tabular-nums;
  line-height: var(--line-height-tight);
  overflow-wrap: break-word;
`;

export const StatHint = styled.span`
  color: var(--muted);
  font-size: var(--font-size-xs);
`;

export const StatAction = styled.span`
  display: inline-flex;
  margin-block: calc(var(--space-1) * -1);
  margin-inline: auto calc(var(--space-1) * -1);
`;
