import { styled } from 'next-yak';

import { spin } from '../../styles/motion';

export const BusyIcon = styled.span`
  display: inline-flex;
  animation: ${spin} var(--duration-spin) linear infinite;

  @media (prefers-reduced-motion: reduce) {
    animation-duration: var(--duration-pulse) !important;
    animation-iteration-count: infinite !important;
  }
`;
