import { styled } from 'next-yak';

export const RunnerRoot = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  min-width: 0;
  padding: var(--layout-page-padding-y) var(--layout-page-padding-x);

  @media (max-width: 820px) {
    padding: var(--space-5) var(--space-4);
  }
`;

export const RunnerHeader = styled.header`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--space-3) var(--space-5);
`;

export const RunnerTitle = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  min-width: 0;

  & a {
    color: var(--accent-text);
    font-size: var(--font-size-sm);
  }
`;

export const RunnerControls = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-4);
`;
