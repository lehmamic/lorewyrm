import { styled } from 'next-yak';

export const MarksRoot = styled.div`
  display: flex;
  align-items: flex-start;
  gap: var(--space-2);
  min-width: 0;

  @media (pointer: coarse) {
    & > button {
      min-width: calc(var(--space-12) - var(--space-1));
      min-height: calc(var(--space-12) - var(--space-1));
    }
  }
`;

export const MarkList = styled.ul`
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  gap: var(--space-2);
  min-width: 0;
  margin: 0;
  padding: 0;
  list-style: none;

  & > li {
    display: flex;
    min-width: 0;
    max-width: 100%;
  }
`;
