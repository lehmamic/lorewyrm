import { styled } from 'next-yak';

export const PreviewRoot = styled.aside`
  min-width: 0;
  padding: var(--space-2) var(--space-5);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-lg);
  background: var(--surface);

  @media (min-width: 1181px) {
    --preview-top: calc(var(--layout-header-height) + var(--layout-context-bar-height) + var(--space-4));
    position: sticky;
    top: var(--preview-top);
    max-height: calc(100dvh - var(--preview-top) - var(--space-4));
    overflow-y: auto;
  }

  @media (max-width: 1180px) {
    position: sticky;
    bottom: 0;
    z-index: var(--z-sticky);
    max-height: 60dvh;
    overflow-y: auto;
    box-shadow: var(--shadow-lg);
  }
`;

export const PreviewSections = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
`;
