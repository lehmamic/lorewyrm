import { styled } from 'next-yak';

export const RestForm = styled.form`
  display: contents;
`;

export const ReturnLists = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
`;

export const ReturnNote = styled.span`
  display: block;
  color: var(--muted);
  font-size: var(--font-size-sm);
`;
