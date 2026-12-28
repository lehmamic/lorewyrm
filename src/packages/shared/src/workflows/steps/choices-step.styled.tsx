import { styled } from 'next-yak';

// Without a text it takes no gap of the step.
export const LiveNotice = styled.div`
  &:empty {
    position: absolute;
  }
`;
