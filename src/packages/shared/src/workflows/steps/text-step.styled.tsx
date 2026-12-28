import { styled } from 'next-yak';

import { fieldTouchStyles } from '../../details/field-touch-styles';

export const TextFields = styled.div`
  display: contents;

  ${fieldTouchStyles};
`;

export const DetailFields = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;
  overflow-wrap: anywhere;
`;

export const StepAction = styled.div`
  @media (pointer: coarse) {
    & > button {
      min-height: calc(var(--space-12) - var(--space-1));
    }
  }
`;
