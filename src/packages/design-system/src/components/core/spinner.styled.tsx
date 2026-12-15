import { styled } from 'next-yak';

import { spin } from '../../styles/motion';

export const SpinnerIcon = styled.svg`
  flex: none;
  width: 1em;
  height: 1em;
  color: currentColor;
  animation: ${spin} var(--duration-spin) linear infinite;

  @media (prefers-reduced-motion: reduce) {
    animation-duration: var(--duration-pulse) !important;
    animation-iteration-count: infinite !important;
  }
`;
