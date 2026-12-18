import { styled } from 'next-yak';

export const PreviewRoot = styled.aside`
  min-width: 0;
  padding: var(--space-2) var(--space-5);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-lg);
  background: var(--surface);
`;

export const PreviewSections = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
`;
