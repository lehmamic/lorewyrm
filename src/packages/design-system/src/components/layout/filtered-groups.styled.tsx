import { styled } from 'next-yak';

export const FilteredGroupsRoot = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;
`;

export const FilteredGroupRoot = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
`;

export const FilteredGroupHead = styled.div`
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;

  & > :first-child {
    min-width: 0;
    overflow-wrap: anywhere;
  }
`;
