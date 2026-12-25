import { styled } from 'next-yak';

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

export const PageStatus = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2) var(--space-4);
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
  grid-template-columns: repeat(auto-fill, minmax(min(100%, calc(var(--space-12) * 5)), 1fr));
  gap: var(--space-4);
`;

export const PageIdentity = styled.div`
  display: flex;
  align-items: center;
  gap: var(--space-4);
  min-width: 0;
  overflow-wrap: anywhere;
`;

export const BannerIdentity = styled.div`
  display: flex;
  align-items: center;
  gap: var(--space-4);
  min-width: 0;
  overflow-wrap: anywhere;

  & > span {
    box-shadow: 0 0 0 var(--focus-ring-width) var(--on-accent);
  }

  h1 {
    color: inherit;
  }

  a:focus-visible {
    outline-color: var(--on-accent);
  }
`;

export const BannerDescription = styled.p`
  margin: 0;
  font-size: var(--font-size-sm);

  a {
    color: inherit;
    text-decoration: underline;
  }
`;
