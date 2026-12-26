import { styled } from 'next-yak';

import { Button } from '@lorewyrm/design-system';

export const RollButtonRoot = styled(Button)`
  flex: 0 1 auto;
  height: auto;
  min-width: 0;
  max-width: 100%;
  min-height: var(--control-height-sm);
  padding-block: var(--space-1);
  font-variant-numeric: tabular-nums;
  line-height: 1.25;
  text-align: left;
  white-space: normal;
  overflow-wrap: break-word;

  @media (pointer: coarse) {
    min-height: calc(var(--space-12) - var(--space-1));
    min-width: calc(var(--space-12) - var(--space-1));
  }
`;
