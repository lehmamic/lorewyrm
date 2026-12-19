import { styled } from 'next-yak';

export const ResultArea = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  padding-top: var(--space-4);
  transition: opacity var(--duration-fast) var(--ease-out);

  &[aria-busy='true'] {
    opacity: 0.6;
  }
`;

export const FilterBar = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
`;

export const SearchField = styled.div`
  flex: 1 1 var(--popover-min-width);
  min-width: 0;
`;

export const FacetField = styled.div`
  flex: 0 1 calc(var(--space-12) * 4);
  min-width: calc(var(--space-12) * 3);
`;

export const ListFooter = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
`;

export const ListHeader = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
`;
