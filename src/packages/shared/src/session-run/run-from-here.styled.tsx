import { styled } from 'next-yak';

import { Button } from '@lorewyrm/design-system';

export const RunButton = styled(Button)`
  height: auto;
  min-height: var(--control-height-sm);
  padding-block: var(--space-1);
  line-height: var(--line-height-tight);
  white-space: normal;
  overflow-wrap: anywhere;

  @media (pointer: coarse) {
    min-height: calc(var(--space-12) - var(--space-1));
  }
`;
