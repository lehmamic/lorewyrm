import { styled } from 'next-yak';

export const Frame = styled.div`
  overflow: hidden;
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-lg);
`;

export const FrameBody = styled.div`
  padding: var(--space-6);
  color: var(--muted);
  font-size: var(--font-size-sm);
`;
