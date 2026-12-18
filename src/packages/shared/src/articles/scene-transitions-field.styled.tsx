import { styled } from 'next-yak';

export const SceneTransitionsRoot = styled.section`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-3);
  min-width: 0;
`;

export const SceneTransitionItems = styled.ul`
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  width: 100%;
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const SceneTransitionItem = styled.li`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
`;

export const SceneTransitionRow = styled.div`
  display: flex;
  align-items: center;
  gap: var(--space-1);

  & > :first-child {
    flex: 1;
    min-width: 0;
  }
`;
