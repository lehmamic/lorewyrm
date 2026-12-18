import { styled } from 'next-yak';

export const DetailRoot = styled.article`
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
  max-width: var(--layout-content-max);
  min-width: 0;
`;

export const DetailHeader = styled.header`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
`;

export const TitleRow = styled.div`
  display: flex;
  align-items: center;
  gap: var(--space-2);
  overflow-wrap: anywhere;
`;

export const DetailFacts = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-3);
  color: var(--text-2);
`;

export const DetailActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
`;
