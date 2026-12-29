import { styled } from 'next-yak';

export const NextPageRow = styled.div`
  display: grid;
  place-items: center;
  min-height: var(--control-height-md);
`;

export const PickerStatusRow = styled.div`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-3);
  min-width: 0;
`;

export const PickerCount = styled.span`
  flex: none;
  margin-left: auto;
  color: var(--muted);
  font-size: var(--font-size-sm);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
`;
