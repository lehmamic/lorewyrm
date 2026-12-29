import { styled } from 'next-yak';

export const BooksToolContent = styled.div`
  --measure-prose: 100%;

  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;
`;

export const ReaderBar = styled.div`
  display: flex;
  flex: none;
  flex-wrap: wrap;
  gap: var(--space-2);
  padding: var(--space-2);
  border-bottom: var(--border-width) solid var(--border);
`;
