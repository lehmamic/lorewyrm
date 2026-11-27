import { styled } from 'next-yak';

export const Page = styled.main`
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  max-width: 900px;
  padding: 28px 36px;
`;

export const Title = styled.h1`
  margin: 0;
  font-size: var(--text-2xl);
  letter-spacing: -0.015em;
`;

export const Actions = styled.div`
  display: flex;
  gap: var(--space-2);
`;
