import { styled } from 'next-yak';

export const HistoryList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const HistoryEntry = styled.li`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-1) var(--space-4);
  min-width: 0;
  overflow-wrap: anywhere;

  a {
    color: var(--accent-text);
  }
`;
