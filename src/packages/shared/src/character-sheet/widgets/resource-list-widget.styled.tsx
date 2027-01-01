import { styled } from 'next-yak';

export const ResourceGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, calc(var(--space-12) * 5)), 1fr));
  gap: var(--space-4) var(--space-6);
`;

export const ResourceCounter = styled.div`
  min-width: 0;
`;

export const ResourceNote = styled.div`
  color: var(--muted);
  font-size: var(--font-size-sm);
  overflow-wrap: anywhere;
`;
