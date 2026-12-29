import { css, styled } from 'next-yak';
import { Slot } from 'radix-ui';

import { mainArea } from '../../styles/breakpoint';
import { focusRing, focusRingInset } from '../../styles/focus';
import { toneColor, toneSoft } from '../../styles/tone';
import type { Tone } from '../core/tone';

export const MonthRoot = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  width: 100%;
  min-width: 0;
  color: var(--text);
`;

export const MonthHeader = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-1-5);
`;

export const MonthName = styled.div`
  min-width: calc(var(--space-12) * 3);
  text-align: center;
  font-size: var(--font-size-lg);
  font-weight: var(--font-weight-semibold);
  letter-spacing: var(--tracking-tight);
  font-variant-numeric: tabular-nums;

  @container ${mainArea.phone} {
    flex: 1;
    min-width: 0;
    font-size: var(--font-size-base);
  }
`;

export const MonthTable = styled.table`
  width: 100%;
  table-layout: fixed;
  border-collapse: separate;
  border-spacing: 0;
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  background: var(--surface);

  & tbody tr:last-child td:first-child {
    border-bottom-left-radius: var(--radius-lg);
  }

  & tbody tr:last-child td:last-child {
    border-bottom-right-radius: var(--radius-lg);
  }
`;

export const MonthWeekday = styled.th`
  padding: var(--space-2);
  color: var(--muted);
  font-size: var(--font-size-2xs);
  font-weight: var(--font-weight-semibold);
  letter-spacing: var(--tracking-wide);
  text-align: left;
  text-transform: uppercase;

  @container ${mainArea.phone} {
    padding: var(--space-2) 0;
    text-align: center;
    letter-spacing: normal;
  }
`;

export const MonthDay = styled.td`
  position: relative;
  height: calc(var(--space-12) * 2.25);
  padding: var(--space-1);
  border-top: 1px solid var(--border);
  vertical-align: top;

  & + & {
    border-left: 1px solid var(--border);
  }

  &[data-weekend='true'] {
    background: color-mix(in srgb, var(--surface-2) 70%, var(--surface));
  }

  &[data-outside='true'] {
    color: var(--muted);
  }

  @container ${mainArea.phone} {
    height: var(--space-16);
    padding: var(--space-0-5) 0;
  }
`;

export const MonthDayNumber = styled.span`
  position: relative;
  z-index: 1;
  display: grid;
  place-items: center;
  width: var(--control-height-xs);
  height: var(--control-height-xs);
  border-radius: var(--radius-full);
  font-size: var(--font-size-sm);
  font-variant-numeric: tabular-nums;
  pointer-events: none;

  &[data-today='true'] {
    background: var(--grad-brand);
    color: var(--on-accent);
    font-weight: var(--font-weight-bold);
  }

  @container ${mainArea.phone} {
    margin: 0 auto;
  }
`;

export const MonthDayContent = styled.div`
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  min-width: 0;
  margin-top: var(--space-1);
`;

export const MonthAddButton = styled.button`
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  width: 100%;
  padding: 0;
  border: 0;
  border-radius: inherit;
  background: none;
  color: var(--muted);
  cursor: pointer;
  transition: var(--transition-colors);
  ${focusRingInset};

  & > svg {
    width: var(--icon-size-md);
    height: var(--icon-size-md);
    opacity: 0;
    transition: opacity var(--duration-fast) var(--ease-out);
  }

  &:hover {
    background: var(--hover);
  }

  &:hover > svg,
  &:focus-visible > svg {
    opacity: 1;
  }

  @media (hover: none) {
    & > svg {
      opacity: 0.45;
    }
  }

  @container ${mainArea.phone} {
    align-items: end;
    padding-bottom: var(--space-2);
  }
`;

const entry = css<{ $tone: Tone }>`
  position: relative;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  column-gap: var(--space-1);
  width: 100%;
  min-width: 0;
  padding: var(--space-0-5) var(--space-1-5);
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  background: ${({ $tone }) => toneSoft($tone)};
  color: var(--text);
  font-size: var(--font-size-xs);
  line-height: var(--line-height-snug);
  text-align: left;
  text-decoration: none;
  transition: var(--transition-colors);
  ${focusRing};

  &:hover {
    border-color: ${({ $tone }) => toneColor($tone)};
  }

  &[data-tentative='true'] {
    border-style: dashed;
    border-color: ${({ $tone }) => toneColor($tone)};
    background: none;
  }

  @container ${mainArea.phone} {
    flex-wrap: nowrap;
    justify-content: center;
    min-height: var(--control-height-lg);
    padding: 0;
  }
`;

export const MonthEntry = styled.span<{ $tone: Tone }>`
  ${entry};
`;

export const MonthEntrySlot = styled(Slot.Root)<{ $tone: Tone }>`
  ${entry};
`;

export const MonthEntryIcon = styled.span<{ $tone: Tone }>`
  display: inline-flex;
  flex: none;
  color: ${({ $tone }) => toneColor($tone)};

  & > svg {
    width: var(--icon-size-xs);
    height: var(--icon-size-xs);
  }

  @container ${mainArea.phone} {
    & > svg {
      width: var(--icon-size-md);
      height: var(--icon-size-md);
    }
  }
`;

const hiddenOnPhone = css`
  @container ${mainArea.phone} {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
`;

export const MonthEntryTime = styled.span`
  min-width: 0;
  overflow: hidden;
  color: var(--text-2);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  ${hiddenOnPhone};
`;

export const MonthEntryText = styled.span`
  flex: 1 1 var(--space-12);
  min-width: 0;
  overflow: hidden;
  font-weight: var(--font-weight-medium);
  text-overflow: ellipsis;
  white-space: nowrap;
  ${hiddenOnPhone};
`;
