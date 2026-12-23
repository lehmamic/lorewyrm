import { styled } from 'next-yak';

export const SortableListRoot = styled.ol`
  display: flex;
  flex-direction: column;
  min-width: 0;
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const SortableRow = styled.li`
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--space-1);
  min-width: 0;
  padding-inline: var(--space-3);

  & + & {
    border-top: var(--border-width) solid var(--border);
  }

  &[data-dragging='true'] {
    opacity: 0.5;
  }

  &[data-drop='before']::before,
  &[data-drop='after']::after {
    content: '';
    position: absolute;
    right: var(--space-3);
    left: var(--space-3);
    height: var(--border-width-thick);
    border-radius: var(--radius-full);
    background: var(--brand);
    pointer-events: none;
  }

  &[data-drop='before']::before {
    top: calc(var(--border-width-thick) * -1);
  }

  &[data-drop='after']::after {
    bottom: calc(var(--border-width-thick) * -1);
  }
`;

export const SortableHandle = styled.span`
  display: inline-flex;
  flex: none;
  padding: var(--space-1);
  color: var(--muted);
  cursor: grab;

  &:hover {
    color: var(--text);
  }

  &:active {
    cursor: grabbing;
  }

  & > svg {
    width: var(--icon-size-md);
    height: var(--icon-size-md);
  }
`;

export const SortableContent = styled.div`
  flex: 1;
  min-width: 0;
`;

export const SortableActions = styled.div`
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--space-1);
`;
