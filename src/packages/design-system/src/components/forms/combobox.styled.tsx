import { Command } from 'cmdk';
import { styled } from 'next-yak';
import { Popover } from 'radix-ui';

import { fieldTrigger } from '../../styles/field';
import { groupLabel, listItem, popoverSurface } from '../../styles/surface';
import { fieldSizeStyles } from './field-size-styles';

export const ComboboxTrigger = styled.button`
  ${fieldTrigger};
  ${fieldSizeStyles};
`;

export const TriggerValue = styled.span`
  display: inline-flex;
  flex: 1;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;

  & > svg {
    flex: none;
    width: var(--icon-size-md);
    height: var(--icon-size-md);
  }
`;

export const ComboboxContent = styled(Popover.Content)`
  ${popoverSurface};
  display: flex;
  flex-direction: column;
  width: max(var(--radix-popover-trigger-width), var(--popover-min-width));
  max-height: min(var(--radix-popover-content-available-height), var(--popover-max-height));
  overflow: hidden;
`;

export const CommandRoot = styled(Command)`
  display: flex;
  flex-direction: column;
  min-height: 0;
`;

export const SearchRow = styled.div`
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--space-1-5);
  padding: var(--space-1-5) var(--space-2-5);
  border-bottom: var(--border-width) solid var(--border);
  color: var(--muted);

  & > svg {
    flex: none;
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
  }
`;

export const SearchField = styled(Command.Input)`
  flex: 1;
  min-width: 0;
  padding: var(--space-1) 0;
  border: 0;
  background: transparent;
  color: var(--text);
  font: inherit;
  font-size: var(--font-size-sm);
  outline: none;

  &::placeholder {
    color: var(--muted);
  }
`;

export const List = styled(Command.List)`
  min-height: 0;
  padding: var(--space-1);
  overflow: auto;
  overscroll-behavior: contain;
`;

export const Empty = styled(Command.Empty)`
  padding: var(--space-2-5);
  color: var(--muted);
  font-size: var(--font-size-xs);
`;

export const Group = styled(Command.Group)`
  & [cmdk-group-heading] {
    ${groupLabel};
  }
`;

export const Item = styled(Command.Item)`
  ${listItem};
  color: var(--text);

  &[aria-selected='true'] {
    background: var(--hover);
  }

  &[data-checked='true'] {
    background: var(--accent-soft);
    color: var(--accent-text);
    font-weight: var(--font-weight-semibold);
  }
`;

export const ItemLabel = styled.span`
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;

  &[data-description='below'] {
    white-space: normal;

    & > span {
      display: block;
    }
  }
`;

export const ItemDescription = styled.span`
  color: var(--muted);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-regular);
`;

export const ItemCheck = styled.span`
  display: inline-flex;
  flex: none;
  color: var(--accent-text);

  & > svg {
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
  }
`;

export const CreateItem = styled(Command.Item)`
  ${listItem};
  margin-top: var(--space-1);
  color: var(--accent-text);

  &[aria-selected='true'] {
    background: var(--accent-soft);
  }
`;
