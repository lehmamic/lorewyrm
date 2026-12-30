import { styled } from 'next-yak';

import { Button, DropdownMenuContent } from '@lorewyrm/design-system';

export const RunButton = styled(Button)`
  height: auto;
  min-height: var(--control-height-sm);
  padding-block: var(--space-1);
  line-height: var(--line-height-tight);
  white-space: normal;
  overflow-wrap: anywhere;
  scroll-margin-block: calc(var(--layout-shell-top-height) + var(--space-4));

  @media (pointer: coarse) {
    min-height: calc(var(--space-12) - var(--space-1));
  }
`;

export const SessionMenu = styled(DropdownMenuContent)`
  max-width: var(--radix-dropdown-menu-content-available-width);
`;

export const SessionChoice = styled.span`
  display: flex;
`;

export const SessionChoiceTitle = styled.span`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
`;

export const SessionChoiceMeta = styled.span`
  flex: none;
  white-space: pre;
`;
