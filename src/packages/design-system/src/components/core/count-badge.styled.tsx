import { styled } from 'next-yak';

export const CountBadgeRoot = styled.span`
  position: relative;
  display: inline-flex;
`;

export const CountBadgeValue = styled.span`
  position: absolute;
  top: calc(var(--space-1) * -1);
  right: calc(var(--space-1) * -1);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: var(--space-4);
  height: var(--space-4);
  padding: 0 var(--space-1);
  border-radius: var(--radius-full);
  background: var(--danger-solid);
  color: var(--on-danger);
  font-size: var(--font-size-2xs);
  font-weight: var(--font-weight-semibold);
  font-variant-numeric: tabular-nums;
  line-height: 1;
  pointer-events: none;
`;
