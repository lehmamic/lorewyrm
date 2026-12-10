import { styled } from 'next-yak';

export const PageRoot = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
  max-width: var(--layout-content-max);
  padding: var(--layout-page-padding-y) var(--layout-page-padding-x);

  @media (max-width: 820px) {
    padding: var(--space-5) var(--space-4);
  }
`;

export const PageHeader = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
`;

export const PageDescription = styled.p`
  margin: 0;
  color: var(--muted);
  font-size: var(--font-size-sm);
`;
