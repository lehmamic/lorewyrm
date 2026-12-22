import { styled } from 'next-yak';

import { mainArea } from '@lorewyrm/design-system';

export const BookOwnerRoot = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
  align-items: center;
  gap: var(--space-3) var(--space-5);
  padding: var(--space-4) var(--space-5);

  @container ${mainArea.belowLaptop} {
    grid-template-columns: minmax(0, 1fr);
  }

  @container ${mainArea.phone} {
    padding-inline: var(--space-4);
  }
`;

export const BookOwnerIdentity = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-0-5);
  min-width: 0;
  overflow-wrap: anywhere;
`;

export const BookOwnerSwitches = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3) var(--space-5);
  min-width: 0;
`;
