import { styled } from 'next-yak';

import { Button } from '@lorewyrm/design-system';

export const MoreButton = styled(Button)`
  /* The icon stands under the text of the card. */
  margin-inline-start: calc(-1 * var(--space-3));

  @media (pointer: coarse) {
    min-height: calc(var(--space-12) - var(--space-1));
  }
`;

export const MorePanel = styled.div`
  display: flex;
  flex-direction: column;
  align-self: stretch;
  gap: var(--space-2);
  min-width: 0;
  color: var(--text);
  font-size: var(--font-size-sm);
  overflow-wrap: anywhere;

  &[hidden] {
    display: none;
  }
`;
