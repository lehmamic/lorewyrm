import { styled } from 'next-yak';

export const OverviewRoot = styled.div`
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: var(--space-2);
  width: calc(var(--space-12) * 9);
  max-width: calc(100vw - var(--space-12));
`;

export const OverviewGrid = styled.ul`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(calc(var(--space-12) * 2.75), 1fr));
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;

  & > li {
    display: grid;
    min-width: 0;
  }
`;
