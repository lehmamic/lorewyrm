import { styled } from 'next-yak';

export const FilteredGroupsRoot = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;
`;

export const FilteredGroupsChips = styled.div`
  min-width: 0;

  & button {
    max-width: 100%;
    text-align: start;
    white-space: normal;
    overflow-wrap: anywhere;
  }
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

export const FilteredGroupAsideHead = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: var(--space-2) var(--space-6);
  min-width: 0;

  & > * {
    max-width: 100%;
  }
`;

export const FilteredGroupAside = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: var(--space-2) var(--space-6);
  min-width: 0;
`;
