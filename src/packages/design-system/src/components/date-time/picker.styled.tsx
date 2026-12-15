import { css, styled } from 'next-yak';
import { Popover } from 'radix-ui';

import { fieldBase, fieldTrigger } from '../../styles/field';
import { focusRing } from '../../styles/focus';
import { popoverSurface } from '../../styles/surface';

export const PickerWrapper = styled.span`
  position: relative;
  display: inline-flex;
  min-width: 0;
  max-width: 100%;
  vertical-align: middle;
`;

export const PickerTrigger = styled.button<{ $hasClear?: boolean }>`
  ${fieldTrigger};
  flex: 1 1 auto;
  min-width: var(--popover-min-width);
  font-variant-numeric: tabular-nums;

  & > svg:first-child {
    flex: none;
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
    margin-left: 0;
    color: var(--accent);
    transform: none;
  }

  ${({ $hasClear }) =>
    $hasClear &&
    css`
      padding-right: var(--space-8);
    `}
`;

export const PickerValue = styled.span`
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const PickerClear = styled.button`
  position: absolute;
  top: 50%;
  right: var(--space-2);
  display: inline-grid;
  place-items: center;
  width: var(--space-5);
  height: var(--space-5);
  padding: 0;
  border: 0;
  border-radius: var(--radius-full);
  background: transparent;
  color: var(--muted);
  cursor: pointer;
  transform: translateY(-50%);
  transition: var(--transition-colors);

  ${focusRing};

  &:hover {
    background: var(--hover);
    color: var(--text);
  }

  & > svg {
    width: var(--icon-size-xs);
    height: var(--icon-size-xs);
  }
`;

export const PickerContent = styled(Popover.Content)<{ $compact?: boolean }>`
  ${popoverSurface};
  display: flex;
  flex-direction: column;
  gap: var(--space-2-5);
  width: calc(var(--control-height-md) * 7 + var(--space-0-5) * 8 + var(--space-3) * 2);
  max-width: calc(100vw - var(--space-4));
  padding: var(--space-3);
  border-radius: var(--radius-xl);
  background: color-mix(in srgb, var(--surface-overlay) 92%, transparent);
  backdrop-filter: blur(var(--blur-popover)) saturate(1.2);
  box-shadow: var(--shadow-popover-accent);

  ${({ $compact }) =>
    $compact &&
    css`
      width: calc(var(--popover-min-width) + var(--space-10));
    `}
`;

export const PickerSection = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  padding-top: var(--space-2-5);
  border-top: var(--border-width) solid var(--border);

  & > svg {
    flex: none;
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
    color: var(--muted);
  }
`;

export const PickerFooter = styled.div`
  display: flex;
  align-items: center;
  gap: var(--space-1-5);
`;

export const PickerSpacer = styled.span`
  flex: 1;
`;

export const PresetList = styled.div`
  display: flex;
  flex: 1 0 100%;
  order: 1;
  flex-wrap: wrap;
  gap: var(--space-1);
  min-width: 0;
`;

export const PresetChip = styled.button`
  flex: none;
  white-space: nowrap;
  padding: var(--space-0-5) var(--space-2);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-full);
  background: var(--surface);
  color: var(--text-2);
  font: inherit;
  font-size: var(--font-size-xs);
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  transition: var(--transition-colors);

  ${focusRing};

  &:hover {
    border-color: var(--accent);
    color: var(--text);
  }

  &[aria-pressed='true'] {
    border-color: var(--accent);
    background: var(--accent-soft);
    color: var(--text);
    font-weight: var(--font-weight-semibold);
  }
`;

export const TimeTextInput = styled.input`
  ${fieldBase};
  flex: none;
  width: calc(var(--control-height-md) * 2);
  min-height: var(--control-height-sm);
  padding: var(--space-1) var(--space-1-5);
  font-size: var(--font-size-sm);
  font-variant-numeric: tabular-nums;
  text-align: center;
`;
