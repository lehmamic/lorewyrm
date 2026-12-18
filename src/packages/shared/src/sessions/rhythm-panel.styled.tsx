import { styled } from 'next-yak';

export const PanelRoot = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-3) var(--space-3-5);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-lg);
  background: var(--surface);
`;

export const PanelHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
`;

export const PanelHint = styled.p`
  margin: 0;
  color: var(--muted);
  font-size: var(--font-size-sm);
`;

export const FreeDates = styled.ul`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
`;
