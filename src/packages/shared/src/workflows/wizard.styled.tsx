import { styled } from 'next-yak';

import { mainArea } from '@lorewyrm/design-system';

export const WizardCard = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  max-width: calc(var(--space-12) * 14);
  padding: var(--space-6);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-lg);
  background: var(--surface);

  @container ${mainArea.belowLaptop} {
    padding: var(--space-4);
  }
`;

export const WizardFooter = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  padding-top: var(--space-4);
  border-top: var(--border-width) solid var(--divider);
`;

export const WizardFooterEnd = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-3);
`;
