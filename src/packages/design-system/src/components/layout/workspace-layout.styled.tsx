import { styled } from 'next-yak';

import { mainArea } from '../../styles/breakpoint';

export const WorkspaceLayoutRoot = styled.div`
  display: grid;
  grid-template-columns: var(--layout-list-width) minmax(0, 1fr);
  align-items: start;
  gap: var(--space-6);
  padding: var(--layout-page-padding-y) var(--layout-page-padding-x);

  @container ${mainArea.belowLaptop} {
    padding: var(--space-5) var(--space-4);
  }

  @container (max-width: 719px) {
    grid-template-columns: minmax(0, 1fr);
  }
`;

export const WorkspaceSidebarRoot = styled.section`
  position: sticky;
  top: calc(var(--layout-shell-top-height) + var(--space-4));
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;

  @container (max-width: 719px) {
    position: static;
  }
`;

export const WorkspaceHeaderRoot = styled.header`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
`;

export const WorkspaceSubtitleRoot = styled.p`
  margin: 0;
  color: var(--muted);
  font-size: var(--font-size-sm);
`;

export const WorkspaceContentRoot = styled.div`
  min-width: 0;
`;
