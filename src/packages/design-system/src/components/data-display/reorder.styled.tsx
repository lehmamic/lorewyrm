import { styled } from 'next-yak';

export const ReorderRoot = styled.div`
  position: relative;
  min-width: 0;
`;

export const ReorderDropLine = styled.div<{ $top: number }>`
  position: absolute;
  top: ${({ $top }) => $top}px;
  right: 0;
  left: 0;
  height: var(--border-width-thick);
  border-radius: var(--radius-full);
  background: var(--brand);
  transform: translateY(-50%);
  pointer-events: none;
`;

export const ReorderGrip = styled.span`
  display: inline-flex;

  button {
    scroll-margin-block: calc(var(--layout-shell-top-height, 0px) + var(--space-16)) var(--space-16);
    touch-action: none;
    cursor: grab;
  }

  button[data-dragging='true'] {
    cursor: grabbing;
    color: var(--text);
    background: var(--hover);
  }
`;
