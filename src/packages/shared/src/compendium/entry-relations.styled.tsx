import { styled } from 'next-yak';

export const RelationNames = styled.ul`
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-1) var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;

  & > li:not(:last-child)::after {
    content: ',';
  }

  @media (pointer: coarse) {
    row-gap: var(--space-3);

    & a,
    & button {
      display: inline-block;
      padding-block: var(--space-1);
    }
  }
`;
