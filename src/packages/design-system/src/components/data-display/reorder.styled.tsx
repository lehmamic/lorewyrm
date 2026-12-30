import { styled } from 'next-yak';

export const ReorderRoot = styled.div`
  position: relative;
  min-width: 0;

  & [data-reorder-item] {
    transition: background-color var(--duration-slower) var(--ease-out);
  }

  & [data-reorder-state='dragged'] {
    background: var(--hover);
  }

  & [data-reorder-state='dragged'] > * {
    opacity: 0.4;
  }

  /* The highlight comes at once and only fades out. */
  & [data-reorder-state='landed'] {
    background: var(--accent-soft);
    transition: none;
  }

  @media (prefers-reduced-motion: reduce) {
    & [data-reorder-item] {
      transition: none;
    }
  }
`;

export const ReorderDropLine = styled.div<{ $top: number }>`
  position: absolute;
  z-index: var(--z-raised);
  top: ${({ $top }) => $top}px;
  right: 0;
  left: 0;
  height: var(--space-1);
  border-radius: var(--radius-full);
  background: var(--accent-text);
  box-shadow: 0 0 0 var(--space-0-5) var(--surface);
  transform: translateY(-50%);
  pointer-events: none;

  &::before {
    content: '';
    position: absolute;
    top: 50%;
    left: 0;
    width: var(--space-3);
    height: var(--space-3);
    border-radius: var(--radius-full);
    background: inherit;
    box-shadow: inherit;
    transform: translateY(-50%);
  }
`;

export const ReorderTag = styled.div`
  position: fixed;
  z-index: var(--z-tooltip);
  display: flex;
  align-items: baseline;
  gap: var(--space-2);
  max-width: min(var(--tooltip-max-width), calc(100vw - var(--space-4)));
  padding: var(--space-2) var(--space-3);
  border: var(--border-width) solid var(--accent-text);
  border-radius: var(--radius-md);
  background: var(--surface-overlay);
  box-shadow: var(--shadow-md);
  color: var(--text);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-medium);
  white-space: nowrap;
  pointer-events: none;

  & > span {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  & > small {
    flex: none;
    color: var(--muted);
    font-size: var(--font-size-xs);
    font-weight: var(--font-weight-regular);
  }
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
