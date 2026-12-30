import { Command } from 'cmdk';
import { styled } from 'next-yak';
import { Dialog } from 'radix-ui';

import { viewport } from '../../styles/breakpoint';
import { groupLabel, listItem, separatorLine } from '../../styles/surface';
import { panelStyles } from './dialog.styled';

export const CommandRoot = styled(Command)`
  display: flex;
  flex-direction: column;
  width: 100%;
  min-height: 0;
  overflow: hidden;
  border-radius: inherit;
  background: var(--surface-overlay);
  color: var(--text);
`;

export const CommandInputWrapper = styled.div`
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--space-2-5);
  padding: 0 var(--space-4);
  border-bottom: var(--border-width) solid var(--border);
  color: var(--muted);
  transition: var(--transition-colors);

  &:focus-within {
    box-shadow: inset 0 calc(var(--border-width) * -1) 0 var(--accent);
    color: var(--text-2);
  }

  & > svg {
    flex: none;
    width: var(--icon-size-md);
    height: var(--icon-size-md);
  }
`;

export const CommandInputField = styled(Command.Input)`
  flex: 1;
  min-width: 0;
  padding: var(--space-3-5) 0;
  border: 0;
  background: transparent;
  color: var(--text);
  font: inherit;
  font-size: var(--font-size-lg);
  outline: none;

  &::placeholder {
    color: var(--muted);
  }

  &::-webkit-search-cancel-button {
    display: none;
  }
`;

export const CommandListBox = styled(Command.List)`
  max-height: min(var(--popover-max-height), 60vh);
  padding: var(--space-1-5);
  overflow-y: auto;
  overscroll-behavior: contain;
  scroll-padding-block: var(--space-1-5);
`;

export const CommandEmptyState = styled(Command.Empty)`
  padding: var(--space-6) var(--space-4);
  color: var(--muted);
  font-size: var(--font-size-sm);
  text-align: center;
`;

export const CommandGroupBox = styled(Command.Group)`
  & [cmdk-group-heading] {
    ${groupLabel};
  }

  & + & {
    margin-top: var(--space-1);
  }
`;

export const CommandItemIcon = styled.span`
  display: inline-grid;
  flex: none;
  place-items: center;
  width: var(--space-6);
  height: var(--space-6);
  border-radius: var(--radius-sm);
  background: var(--surface-3);
  color: var(--text-2);
  transition: var(--transition-colors);

  & svg {
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
  }
`;

export const CommandItemBox = styled(Command.Item)`
  ${listItem};
  gap: var(--space-2-5);
  min-height: var(--control-height-md);
  font-size: var(--font-size-sm);

  &[data-selected='true'] ${CommandItemIcon} {
    background: var(--grad-brand);
    color: var(--on-accent);
  }
`;

export const CommandItemLabel = styled.span`
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-weight: var(--font-weight-medium);
  text-overflow: ellipsis;
  white-space: nowrap;

  @media ${viewport.phone} {
    overflow-wrap: anywhere;
    white-space: normal;
  }
`;

export const CommandItemDescription = styled.span`
  flex: 0 1 auto;
  max-width: 45%;
  overflow: hidden;
  color: var(--muted);
  font-size: var(--font-size-xs);
  text-overflow: ellipsis;
  white-space: nowrap;
  /* Fades with the background of the row, else it is too pale on it for a moment. */
  transition: var(--transition-colors);

  [data-selected='true'] > & {
    color: var(--text-2);
  }

  @media ${viewport.phone} {
    overflow-wrap: anywhere;
    white-space: normal;
  }
`;

export const CommandHighlightMark = styled.mark`
  background: transparent;
  color: var(--accent);
  font-weight: var(--font-weight-semibold);
`;

export const CommandShortcutText = styled.span`
  flex: none;
  margin-left: auto;
  color: var(--muted);
  font-size: var(--font-size-xs);
  letter-spacing: var(--tracking-wide);
`;

export const CommandSeparatorLine = styled(Command.Separator)`
  ${separatorLine};
  margin: var(--space-1) 0;
`;

export const CommandFooterBar = styled.div`
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-3-5);
  padding: var(--space-2) var(--space-3-5);
  border-top: var(--border-width) solid var(--border);
  background: var(--surface-2);
  color: var(--muted);
  font-size: var(--font-size-xs);
`;

export const CommandHint = styled.span`
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
`;

export const CommandKey = styled.kbd`
  display: inline-grid;
  place-items: center;
  min-width: var(--space-5);
  height: var(--space-5);
  padding: 0 var(--space-1);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-xs);
  background: var(--surface);
  color: var(--text-2);
  font-family: var(--font-sans);
  font-size: var(--font-size-2xs);
  font-weight: var(--font-weight-semibold);
`;

export const CommandDialogPanel = styled(Dialog.Content)`
  ${panelStyles};
  width: 100%;
  max-width: var(--dialog-width-lg);
  overflow: hidden;
  border-color: var(--border-strong);
  background: var(--surface-overlay);
`;
