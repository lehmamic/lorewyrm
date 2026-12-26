import { css, styled } from 'next-yak';

import { Text } from '@lorewyrm/design-system';

export const HeaderRoot = styled.div<{ $hasCard: boolean }>`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-4);
  align-items: start;

  ${({ $hasCard }) =>
    $hasCard &&
    css`
      @container (min-width: 700px) {
        grid-template-columns: minmax(0, 1fr) minmax(0, calc(var(--space-12) * 9));
      }
    `}

  @media (pointer: coarse) {
    & button {
      min-width: calc(var(--space-12) - var(--space-1));
      min-height: calc(var(--space-12) - var(--space-1));
    }
  }
`;

export const HeaderLead = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;

  @container (min-width: 700px) {
    grid-row: 1;
    grid-column: 1;
  }
`;

export const IdentityRoot = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
  overflow-wrap: anywhere;
`;

export const IdentityText = styled(Text)`
  @media (pointer: coarse) {
    line-height: calc(var(--space-12) - var(--space-1));
  }
`;

export const HeaderCore = styled.div`
  display: grid;
  grid-column: 1 / -1;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, calc(var(--space-12) * 6)), 1fr));
  gap: var(--space-4);
  align-items: start;
  min-width: 0;
`;
