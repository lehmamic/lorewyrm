import { styled } from 'next-yak';

import { mainArea } from '@lorewyrm/design-system';

import { WizardCard, WizardFooter } from '../pages/campaigns/new-campaign-page.styled';

export const RunnerCard = styled(WizardCard)`
  --sheet-surface: var(--surface);

  min-width: 0;
  max-width: none;
`;

export const RunnerFooter = styled(WizardFooter)`
  @media (pointer: coarse) {
    & button {
      min-height: calc(var(--space-12) - var(--space-1));
    }
  }
`;

export const IssueList = styled.ul`
  margin: 0;
  padding-left: var(--space-5);
`;

export const SaveText = styled.p<{ $hasFailed: boolean }>`
  margin: 0;
  min-height: var(--space-5);
  color: ${({ $hasFailed }) => ($hasFailed ? 'var(--danger)' : 'var(--muted)')};
  font-size: var(--font-size-sm);
`;

export const RunnerLayout = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) calc(var(--space-12) * 7);
  align-items: start;
  gap: var(--space-5);

  @container ${mainArea.belowLaptop} {
    grid-template-columns: minmax(0, 1fr);
  }
`;
