import { styled } from 'next-yak';

export const NoticeBody = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-3);
  width: min(calc(var(--space-10) * 8), calc(100vw - var(--space-8)));
`;
