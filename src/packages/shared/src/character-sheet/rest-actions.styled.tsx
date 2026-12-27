import { styled } from 'next-yak';

export const RestRoot = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;

  @media (pointer: coarse) {
    & button {
      min-width: calc(var(--space-12) - var(--space-1));
      min-height: calc(var(--space-12) - var(--space-1));
    }
  }
`;

export const RestBar = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: var(--rest-justify, flex-start);
  gap: var(--space-2);

  & > button {
    flex-grow: var(--rest-grow, 0);
  }
`;

export const OfferList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const OfferRow = styled.li`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2) var(--space-4);

  & > div {
    display: flex;
    gap: var(--space-2);
  }
`;
