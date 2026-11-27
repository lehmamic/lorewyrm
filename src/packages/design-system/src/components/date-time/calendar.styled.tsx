import { styled } from 'next-yak';

export const CalendarRoot = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  width: 100%;
  min-width: 0;
  color: var(--text);
  font-size: var(--font-size-sm);
`;

export const CalendarHeader = styled.div`
  display: flex;
  align-items: center;
  gap: var(--space-1-5);
`;

export const CalendarMonthLabel = styled.div`
  flex: 1;
  min-width: 0;
  text-align: center;
  font-size: var(--font-size-base);
  font-weight: var(--font-weight-semibold);
  letter-spacing: var(--tracking-tight);
  font-variant-numeric: tabular-nums;
`;

export const CalendarGrid = styled.table`
  width: 100%;
  border-collapse: separate;
  border-spacing: var(--space-0-5);
  table-layout: fixed;
`;

export const CalendarWeekday = styled.th`
  padding: var(--space-1) 0 var(--space-1-5);
  color: var(--muted);
  font-size: var(--font-size-2xs);
  font-weight: var(--font-weight-semibold);
  letter-spacing: var(--tracking-wide);
  text-align: center;
  text-transform: uppercase;
`;

export const CalendarCell = styled.td`
  padding: 0;
  text-align: center;
`;

export const CalendarDay = styled.button`
  position: relative;
  display: grid;
  place-items: center;
  width: 100%;
  height: var(--control-height-md);
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: none;
  color: var(--text);
  font: inherit;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  transition:
    var(--transition-colors),
    transform var(--duration-instant) var(--ease-out);

  &:hover:not([aria-disabled='true']) {
    background: var(--hover);
  }

  &:focus-visible {
    outline: none;
    box-shadow: 0 0 0 var(--focus-ring-width) var(--focus-ring-color);
  }

  &:active:not([aria-disabled='true']) {
    transform: scale(0.94);
  }

  &[data-weekend='true'] {
    color: color-mix(in srgb, var(--accent) 55%, var(--text));
  }

  &[data-outside='true'] {
    color: var(--muted);
    opacity: 0.45;
  }

  &[data-today='true']::after {
    content: '';
    position: absolute;
    left: 50%;
    bottom: var(--space-1);
    width: var(--space-1);
    height: var(--space-1);
    border-radius: var(--radius-full);
    background: var(--accent);
    transform: translateX(-50%);
  }

  &[data-selected='true'] {
    background: linear-gradient(180deg, color-mix(in srgb, var(--accent) 88%, var(--white)), var(--accent));
    box-shadow: var(--shadow-brand);
    color: var(--on-accent);
    font-weight: var(--font-weight-bold);
    opacity: 1;
  }

  &[data-selected='true']:hover {
    background: linear-gradient(180deg, color-mix(in srgb, var(--accent) 88%, var(--white)), var(--accent));
  }

  &[data-selected='true']::after {
    background: var(--on-accent);
  }

  &[data-selected='true']:focus-visible {
    box-shadow:
      0 0 0 var(--focus-ring-width) var(--surface-overlay),
      0 0 0 calc(var(--focus-ring-width) * 2) var(--focus-ring-color);
  }

  &[aria-disabled='true'] {
    opacity: 0.3;
    cursor: not-allowed;
    text-decoration: line-through;
  }
`;
