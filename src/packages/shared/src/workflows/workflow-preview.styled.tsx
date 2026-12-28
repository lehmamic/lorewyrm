import { styled } from 'next-yak';

import { mainArea } from '@lorewyrm/design-system';

export const PreviewRoot = styled.aside`
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;

  @container ${mainArea.fromLaptop} {
    --preview-top: calc(var(--layout-header-height) + var(--layout-context-bar-height) + var(--space-4));
    position: sticky;
    top: var(--preview-top);
    max-height: calc(100dvh - var(--preview-top) - var(--space-4));
    overflow-y: auto;
    padding: var(--space-4) var(--space-5);
    border: var(--border-width) solid var(--border);
    border-radius: var(--radius-lg);
    background: var(--surface);
  }

  @container ${mainArea.belowLaptop} {
    position: sticky;
    bottom: var(--space-2);
    z-index: var(--z-sticky);
    box-shadow: var(--shadow-lg);
    border-radius: var(--radius-md);
    background: var(--surface);
  }

  @media (pointer: coarse) {
    & > button {
      min-height: calc(var(--space-12) - var(--space-1));
    }
  }
`;

export const PreviewSections = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
`;
