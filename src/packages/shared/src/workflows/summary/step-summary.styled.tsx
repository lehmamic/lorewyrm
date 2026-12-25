import { styled } from 'next-yak';

import { DescriptionList, mainArea } from '@lorewyrm/design-system';

export const SummarySection = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
  padding-top: var(--space-4);
  border-top: var(--border-width) solid var(--divider);
`;

export const SummaryHeader = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
`;

export const SummaryLines = styled(DescriptionList)`
  && {
    grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
  }

  @container ${mainArea.phone} {
    && {
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-1);
    }
  }
`;

export const ValueHint = styled.span`
  color: var(--muted);
`;
