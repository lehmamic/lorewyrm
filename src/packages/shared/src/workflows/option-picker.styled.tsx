import { styled } from 'next-yak';

export const PickerRoot = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
`;

export const PickerStatus = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-1) var(--space-3);
  color: var(--text-2);
  font-size: var(--font-size-sm);
  font-variant-numeric: tabular-nums;

  & > span {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
  }

  & svg {
    width: var(--icon-size-xs);
    height: var(--icon-size-xs);
    color: var(--accent-text);
  }
`;
