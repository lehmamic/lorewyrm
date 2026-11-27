import { styled } from 'next-yak';
import { spin } from '../../styles/motion';

export const SpinnerIcon = styled.svg`
  flex: none;
  width: 1em;
  height: 1em;
  color: currentColor;
  animation: ${spin} 0.8s linear infinite;

  @media (prefers-reduced-motion: reduce) {
    animation-duration: 1.6s !important;
    animation-iteration-count: infinite !important;
  }
`;
