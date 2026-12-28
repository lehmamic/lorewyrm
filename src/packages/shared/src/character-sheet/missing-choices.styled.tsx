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
`;
