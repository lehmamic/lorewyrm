import { keyframes } from 'next-yak';

export const fadeIn = keyframes`
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
`;

export const fadeOut = keyframes`
  from {
    opacity: 1;
  }
  to {
    opacity: 0;
  }
`;

export const popIn = keyframes`
  from {
    opacity: 0;
    transform: translateY(calc(var(--motion-distance-sm) * -1)) scale(0.98);
  }
  to {
    opacity: 1;
    transform: none;
  }
`;

export const popOut = keyframes`
  from {
    opacity: 1;
    transform: none;
  }
  to {
    opacity: 0;
    transform: scale(0.98);
  }
`;

export const dialogIn = keyframes`
  from {
    opacity: 0;
    transform: translateY(var(--motion-distance-md)) scale(0.98);
  }
  to {
    opacity: 1;
    transform: none;
  }
`;

export const slideInRight = keyframes`
  from {
    transform: translateX(100%);
  }
  to {
    transform: none;
  }
`;

export const slideOutRight = keyframes`
  from {
    transform: none;
  }
  to {
    transform: translateX(100%);
  }
`;

export const slideInUp = keyframes`
  from {
    opacity: 0;
    transform: translateY(var(--motion-distance-lg));
  }
  to {
    opacity: 1;
    transform: none;
  }
`;

export const spin = keyframes`
  to {
    transform: rotate(360deg);
  }
`;

export const pulse = keyframes`
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.45;
  }
`;
