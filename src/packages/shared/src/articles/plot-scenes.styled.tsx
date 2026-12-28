import { styled } from 'next-yak';

export const PlotSection = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
`;

export const PlotSectionHeader = styled.header`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
`;

export const PlotSectionTitle = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: var(--space-1) var(--space-3);
`;

export const HiddenRows = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-2);
`;

export const ArticleRows = styled.ol`
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const ArticleRow = styled.li`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: var(--space-1) var(--space-3);
  min-width: 0;
  padding: var(--space-2) 0;
  border-bottom: var(--border-width) solid var(--border);
`;

export const ArticleRowName = styled.span`
  font-weight: var(--font-weight-semibold);
  overflow-wrap: anywhere;
`;

export const ArticleRowSummary = styled.span`
  color: var(--muted);
  font-size: var(--font-size-sm);
  overflow-wrap: anywhere;
`;
