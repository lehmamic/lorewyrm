import { styled } from 'next-yak';

import { focusRing } from '../../styles/focus';
import { listItem } from '../../styles/surface';

export const TimeColumns = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-2);
`;

export const TimeColumnGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  min-width: 0;
`;

export const TimeColumnLabel = styled.div`
  color: var(--muted);
  font-size: var(--font-size-2xs);
  font-weight: var(--font-weight-semibold);
  letter-spacing: var(--tracking-wide);
  text-align: center;
  text-transform: uppercase;
`;

export const TimeColumnList = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-0-5);
  height: calc(var(--control-height-sm) * 6);
  padding: var(--space-1);
  overflow-y: auto;
  overscroll-behavior: contain;
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
  scroll-padding: var(--space-1);

  ${focusRing};
`;

export const TimeOption = styled.div`
  ${listItem};
  flex: none;
  justify-content: center;
  font-variant-numeric: tabular-nums;

  &[data-active='true'] {
    background: var(--hover);
    color: var(--text);
  }

  &[aria-selected='true'] {
    background: var(--accent-soft);
    color: var(--accent-text);
    font-weight: var(--font-weight-semibold);
  }
`;
