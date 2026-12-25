import { styled } from 'next-yak';

import { focusRing } from '../../styles/focus';

export const CropperRoot = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-4);
`;

export const CropStage = styled.div`
  position: relative;
  width: 100%;
  max-width: calc(var(--space-12) * 6);
  aspect-ratio: 1;
  overflow: hidden;
  border-radius: var(--radius-md);
  background: var(--surface-2);
  cursor: grab;
  touch-action: none;
  user-select: none;

  &:active {
    cursor: grabbing;
  }
`;

export const CropImage = styled.img<{ $width: string; $left: string; $top: string }>`
  position: absolute;
  top: ${({ $top }) => $top};
  left: ${({ $left }) => $left};
  width: ${({ $width }) => $width};
  max-width: none;
`;

export const CropMask = styled.div`
  position: absolute;
  inset: 0;
  border: var(--border-width) solid var(--border-strong);
  border-radius: var(--radius-full);
  box-shadow: 0 0 0 calc(var(--space-12) * 6) var(--scrim);
  pointer-events: none;
`;

export const CropControls = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  width: 100%;
`;

export const CropControl = styled.label`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  color: var(--text);
  font-size: var(--font-size-sm);
`;

export const CropRange = styled.input`
  width: 100%;
  height: var(--control-height-lg);
  margin: 0;
  accent-color: var(--accent);
  cursor: pointer;
  ${focusRing};

  &:disabled {
    cursor: not-allowed;
    opacity: 0.5;
  }
`;
