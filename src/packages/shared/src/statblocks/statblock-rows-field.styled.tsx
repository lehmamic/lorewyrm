import { styled } from 'next-yak';

export const RowList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const RowItem = styled.li`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;
`;

export const RowName = styled.span`
  flex: 1 1 calc(var(--space-12) * 2.5);
  min-width: 0;
  overflow-wrap: anywhere;
`;

export const RowBonus = styled.div`
  flex: none;
  width: calc(var(--space-12) * 3);
`;

export const RowSuggestions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-1-5);
`;
