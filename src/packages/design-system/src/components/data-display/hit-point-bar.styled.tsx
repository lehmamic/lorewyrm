import { styled } from 'next-yak';

export const HitPointBarRoot = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
`;

export const HitPointBarHeader = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-1) var(--space-3);
`;

export const HitPointBarLabel = styled.span`
  color: var(--muted);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-medium);
`;

export const HitPointBarValues = styled.span`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: var(--space-1) var(--space-1-5);
  font-variant-numeric: tabular-nums;
`;

export const HitPointBarCurrent = styled.span`
  color: var(--text);
  font-size: var(--font-size-3xl);
  font-weight: var(--font-weight-bold);
  line-height: var(--line-height-tight);
`;

export const HitPointBarMaximum = styled.span`
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  color: var(--muted);
  font-size: var(--font-size-lg);
`;

export const HitPointBarTemporaryGroup = styled.span`
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
`;

export const HitPointBarTemporary = styled.span`
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  padding: var(--space-0-5) var(--space-2);
  border-radius: var(--radius-full);
  background: var(--info-soft);
  color: var(--text);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-medium);

  & > svg {
    width: var(--space-3);
    height: var(--space-3);
    color: var(--info);
  }
`;
