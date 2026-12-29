import { styled } from 'next-yak';

import { mainArea } from '@lorewyrm/design-system';

export const PhoneMonthList = styled.section`
  display: none;
  flex-direction: column;
  gap: var(--space-2);

  @container ${mainArea.phone} {
    display: flex;
  }
`;

export const BelowCalendar = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, calc(var(--space-12) * 6)), 1fr));
  align-items: start;
  gap: var(--space-6);
  max-width: calc(var(--space-12) * 18);
`;
