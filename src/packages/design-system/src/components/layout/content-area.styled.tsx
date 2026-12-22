import { styled } from 'next-yak';

import { mainArea } from '../../styles/breakpoint';
import { ContentWidth } from './content-width';

export const ContentAreaRoot = styled.div<{ $width: ContentWidth }>`
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
  min-width: 0;
  max-width: ${({ $width }) => ($width === ContentWidth.Form ? 'var(--layout-content-max)' : 'none')};
  padding: var(--layout-page-padding-y) var(--layout-page-padding-x);

  @container ${mainArea.belowLaptop} {
    padding: var(--space-5) var(--space-4);
  }
`;
