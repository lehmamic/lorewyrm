import { styled } from 'next-yak';

export const ListControls = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, calc(var(--space-12) * 2.5)), 1fr));
  align-items: center;
  gap: var(--space-2);
`;

export const StackedListControls = styled.div`
  display: grid;
  gap: var(--space-2);
`;

export const ListNoMatch = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-2);
`;

export const ListGroups = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
`;

export const ListGroupRoot = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  min-width: 0;
`;

export const ListGroupHeader = styled.div`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-2);
  padding-inline: var(--space-2-5);
  overflow-wrap: anywhere;
`;
