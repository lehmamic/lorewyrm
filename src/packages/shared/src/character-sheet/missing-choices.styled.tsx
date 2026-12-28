import { styled } from 'next-yak';

export const MissingRoot = styled.div`
  &:empty {
    position: absolute;
  }
`;

export const MissingButtons = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  padding-top: var(--space-1);

  @media (pointer: coarse) {
    & > button {
      min-width: calc(var(--space-12) - var(--space-1));
      min-height: calc(var(--space-12) - var(--space-1));
    }
  }
`;
