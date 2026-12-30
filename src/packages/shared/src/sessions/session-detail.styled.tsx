import { styled } from 'next-yak';

import { mainArea } from '@lorewyrm/design-system';

export const DetailRoot = styled.article`
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
  min-width: 0;
`;

export const DetailColumns = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-items: start;
  gap: var(--space-6) var(--space-8);

  @container ${mainArea.large} {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
`;

export const DetailPreparation = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
  min-width: 0;
`;

export const DetailPlan = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, calc(var(--space-12) * 8)), 1fr));
  align-items: start;
  gap: var(--space-6) var(--space-8);
  min-width: 0;
`;

export const DetailHeader = styled.header`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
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
