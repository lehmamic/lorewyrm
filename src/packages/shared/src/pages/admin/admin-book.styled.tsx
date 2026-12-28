import { styled } from 'next-yak';

export const BookFacts = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: var(--space-5);
`;

export const BookFactsCover = styled.div`
  flex: 0 0 calc(var(--space-12) * 3);
`;

export const BookFactsBody = styled.div`
  display: flex;
  flex: 1 1 calc(var(--space-12) * 2);
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-4);
  min-width: 0;
`;
