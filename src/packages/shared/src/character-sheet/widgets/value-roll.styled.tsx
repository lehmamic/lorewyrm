import { css, styled } from 'next-yak';

import { RollButton } from '../../rolls/roll-button';

export const ValueRollButton = styled(RollButton)`
  flex: none;
  gap: var(--space-1);
  padding-inline: var(--space-1-5);
  font-size: var(--font-size-lg);
  font-weight: var(--font-weight-bold);

  /* As large as the value of a card. A longer text, such as whole dice, would not fit. */
  ${({ text }) =>
    text.length <= 3 &&
    css`
      font-size: var(--font-size-2xl);
      line-height: var(--line-height-tight);
      white-space: nowrap;
    `}

  /* Beside the pencil of a narrow card there is no room for two digits and the dice. */
  ${({ text }) =>
    text.length === 3 &&
    css`
      @container card (max-width: 100px) {
        & svg {
          display: none;
        }
      }
    `}
`;

export const RowRollButton = styled(RollButton)`
  flex: none;
  gap: var(--space-1);
  padding-inline: var(--space-1);

  @media (pointer: fine) {
    min-height: var(--control-height-xs);
    padding-block: 0;
  }
`;
