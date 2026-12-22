import { styled } from 'next-yak';

export const DocumentLayoutRoot = styled.div`
  container-type: inline-size;
  min-width: 0;
`;

export const DocumentLayoutGrid = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) var(--layout-document-aside-width);
  align-items: start;
  gap: var(--space-8);

  @container (min-width: 1040px) {
    &[data-reading] {
      grid-template-columns:
        minmax(0, var(--measure-prose)) minmax(var(--layout-document-aside-width), var(--layout-side-panel-width))
        minmax(0, 1fr);
    }
  }

  @container (max-width: 760px) {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-6);
  }
`;

export const StyledDocumentMain = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  min-width: 0;
`;

export const StyledDocumentAside = styled.aside`
  align-self: stretch;
  min-width: 0;
`;

export const DocumentAsidePanel = styled.div`
  position: sticky;
  top: calc(var(--layout-shell-top-height) + var(--space-4));
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;
  padding: var(--space-4);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-lg);
  background: var(--surface);

  &[data-static] {
    position: static;
  }

  @container (max-width: 760px) {
    position: static;
  }
`;

export const StyledDocumentFooter = styled.div`
  display: flex;
  flex-direction: column;
  grid-column: 1 / -1;
  gap: var(--space-5);
  min-width: 0;
`;
