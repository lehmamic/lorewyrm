import { styled } from 'next-yak';

export const WorkspaceRoot = styled.div`
  display: grid;
  grid-template-columns: var(--layout-list-width) minmax(0, 1fr);
  align-items: start;
  gap: var(--space-6);
  padding: var(--layout-page-padding-y) var(--layout-page-padding-x);

  @media (max-width: 820px) {
    grid-template-columns: minmax(0, 1fr);
    padding: var(--space-5) var(--space-4);
  }
`;

export const WorkspaceSidebar = styled.section`
  position: sticky;
  top: var(--space-4);
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;

  @media (max-width: 820px) {
    position: static;
  }
`;

export const WorkspaceHeader = styled.header`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
`;

export const WorkspaceSubtitle = styled.p`
  margin: 0;
  color: var(--muted);
  font-size: var(--font-size-sm);
`;

export const WorkspaceContent = styled.div`
  min-width: 0;
`;
