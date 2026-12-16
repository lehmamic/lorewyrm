import { styled } from 'next-yak';

export const FormActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: var(--space-2);
`;

export const FormStack = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  max-width: calc(var(--space-12) * 14);
`;

export const FormHint = styled.p`
  margin: 0;
  color: var(--muted);
  font-size: var(--font-size-xs);
`;
