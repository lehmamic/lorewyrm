import { styled } from 'next-yak';

export const PrintLayoutRoot = styled.div`
  min-height: 100dvh;

  @media print {
    min-height: 0;
  }
`;

export const PrintToolbar = styled.header`
  position: sticky;
  top: 0;
  z-index: var(--z-sticky);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-3) var(--space-4);
  border-bottom: var(--border-width) solid var(--border);
  background: var(--surface);

  @media print {
    display: none;
  }
`;

export const PrintToolbarEnd = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: var(--space-3);
  margin-left: auto;
`;

export const PrintNotices = styled.div`
  display: grid;
  gap: var(--space-3);
  max-width: var(--layout-content-max);
  margin: var(--space-4) auto 0;
  padding: 0 var(--space-4);

  @media print {
    display: none;
  }
`;

export const PrintContent = styled.main`
  overflow-x: auto;
  padding: var(--space-6) var(--space-4);

  @media print {
    overflow: visible;
    padding: 0;
  }
`;
