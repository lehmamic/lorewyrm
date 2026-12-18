import { styled } from 'next-yak';

export const PageRoot = styled.div<{ $isWide?: boolean }>`
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
  max-width: ${({ $isWide }) => ($isWide ? 'calc(var(--space-12) * 26)' : 'var(--layout-content-max)')};
  padding: var(--layout-page-padding-y) var(--layout-page-padding-x);

  @media (max-width: 820px) {
    padding: var(--space-5) var(--space-4);
  }
`;

export const PageHeader = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--space-4);
`;

export const PageHeading = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  min-width: 0;
`;

export const PageActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
`;

export const PageDescription = styled.p`
  margin: 0;
  color: var(--muted);
  font-size: var(--font-size-sm);

  a {
    color: var(--accent-text);
  }

  a:hover {
    color: var(--accent-hover);
  }
`;

export const PageSection = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
`;

export const CardGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(calc(var(--space-12) * 5), 1fr));
  gap: var(--space-4);
`;
