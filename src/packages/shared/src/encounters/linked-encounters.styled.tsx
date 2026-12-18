import { styled } from 'next-yak';

export const LinkedRoot = styled.section`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-3);
  min-width: 0;

  & > :not(button) {
    align-self: stretch;
  }
`;

export const LinkedItems = styled.ul`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const LinkedItem = styled.li`
  display: flex;
  align-items: flex-start;
  gap: var(--space-2);
`;

export const LinkedFacts = styled.div`
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 var(--space-3);
  min-width: 0;
  min-height: var(--control-height-sm);
`;

export const LinkedTitle = styled.span`
  flex: 1 1 calc(var(--space-12) * 2);
  min-width: 0;
  overflow-wrap: anywhere;

  & a {
    color: var(--accent-text);
  }
`;
