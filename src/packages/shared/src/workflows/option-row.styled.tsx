import { styled } from 'next-yak';

export const OptionRow = styled.div`
  display: flex;
  align-items: center;
  gap: var(--space-1);
  min-width: 0;

  & > :first-child {
    flex: 1;
    min-width: 0;
  }

  & > :has(> [role='radio']) {
    align-self: stretch;
  }

  @media (pointer: coarse) {
    gap: var(--space-2);
  }
`;

export const OptionBonusRoot = styled.span`
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: var(--space-1);
  font-size: var(--font-size-sm);
  font-variant-numeric: tabular-nums;
  font-weight: var(--font-weight-semibold);
`;

export const OptionGroupRoot = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
`;

export const OptionGroupHeader = styled.div`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-3);
  padding-bottom: var(--space-1);
  border-bottom: var(--border-width) solid var(--divider);
`;

export const CardSections = styled.div`
  display: flex;
  flex-direction: column;
  grid-column: 1 / -1;
  gap: var(--space-4);
  min-width: 0;
`;
