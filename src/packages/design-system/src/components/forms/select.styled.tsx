import { styled } from 'next-yak';
import { Select } from 'radix-ui';

import { fieldTrigger } from '../../styles/field';
import { groupLabel, listItem, popoverSurface, separatorLine } from '../../styles/surface';
import { fieldSizeStyles } from './field-size-styles';

export const SelectTriggerRoot = styled(Select.Trigger)`
  ${fieldTrigger};
  ${fieldSizeStyles};

  &[data-disabled] {
    opacity: 0.55;
    cursor: not-allowed;
  }
`;

export const TriggerValue = styled.span`
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const SelectContentRoot = styled(Select.Content)`
  ${popoverSurface};
  min-width: max(var(--radix-select-trigger-width), var(--popover-min-width));
  max-height: min(var(--radix-select-content-available-height), var(--popover-max-height));
  overflow: hidden;
`;

export const SelectViewport = styled(Select.Viewport)`
  padding: var(--space-1);
`;

export const SelectItemRoot = styled(Select.Item)`
  ${listItem};
  padding-right: var(--space-8);
  color: var(--text);

  @media (pointer: coarse) {
    min-height: calc(var(--space-12) - var(--space-1));
  }

  &[data-state='checked'] {
    background: var(--accent-soft);
    color: var(--accent-text);
    font-weight: var(--font-weight-semibold);
  }

  &[data-state='checked'][data-highlighted] {
    background: var(--accent-soft);
  }
`;

export const SelectItemIndicator = styled(Select.ItemIndicator)`
  position: absolute;
  right: var(--space-2-5);
  display: inline-flex;

  & > svg {
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
  }
`;

export const SelectLabelRoot = styled(Select.Label)`
  ${groupLabel};
`;

export const SelectSeparatorRoot = styled(Select.Separator)`
  ${separatorLine};
`;

export const SelectScrollButton = styled.div`
  display: grid;
  place-items: center;
  height: var(--control-height-xs);
  color: var(--muted);
  cursor: default;

  & > svg {
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
  }
`;
