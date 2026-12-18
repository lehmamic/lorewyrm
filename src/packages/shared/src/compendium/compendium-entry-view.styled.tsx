import { styled } from 'next-yak';

export const EntryFigure = styled.figure`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  margin: 0;
`;

export const EntryImage = styled.img`
  align-self: flex-start;
  max-width: 100%;
  max-height: var(--popover-max-height);
  border-radius: var(--radius-md);
  object-fit: contain;
`;

export const EntryImageCredit = styled.figcaption`
  color: var(--muted);
  font-size: var(--font-size-xs);
`;
