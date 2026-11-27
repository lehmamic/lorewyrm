import { styled } from 'next-yak';

export const Page = styled.main`
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  max-width: var(--layout-content-max);
  padding: var(--layout-page-padding-y) var(--layout-page-padding-x);
`;

export const Header = styled.header`
  display: flex;
  align-items: center;
  gap: var(--space-3);
`;

export const Title = styled.h1`
  margin: 0;
  font-size: var(--font-size-2xl);
  letter-spacing: var(--tracking-tight);
`;

export const Actions = styled.div`
  display: flex;
  gap: var(--space-2);
`;
