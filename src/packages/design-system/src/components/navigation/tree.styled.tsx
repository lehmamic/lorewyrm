import { styled } from 'next-yak';

export const TreeRoot = styled.div`
  min-width: 0;
`;

export const TreeActions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: var(--space-1);
  margin-bottom: var(--space-1);

  @media (pointer: coarse) {
    & > button {
      min-width: calc(var(--space-12) - var(--space-1));
      min-height: calc(var(--space-12) - var(--space-1));
    }
  }
`;

export const TreeList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: var(--space-px);
  min-width: 0;
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const TreeGroup = styled.ul`
  display: flex;
  flex-direction: column;
  gap: var(--space-px);
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const TreeItemRoot = styled.li`
  min-width: 0;
  outline: none;

  &:focus-visible > [data-tree-row] {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: calc(var(--focus-ring-width) * -1);
  }

  &:focus-visible > [data-tree-row] [data-tree-handle] {
    opacity: 1;
  }
`;

export const TreeRow = styled.div<{ $level: number }>`
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--space-1-5);
  min-width: 0;
  min-height: var(--control-height-md);
  padding: var(--space-1) var(--space-2) var(--space-1)
    calc(var(--space-1) + (${({ $level }) => $level} - 1) * var(--layout-tree-indent));
  border-radius: var(--radius-sm);
  color: var(--text-2);
  font-weight: var(--font-weight-medium);
  cursor: pointer;
  user-select: none;
  transition: var(--transition-colors);

  &:hover {
    background: var(--hover);
    color: var(--text);
  }

  &:hover [data-tree-handle] {
    opacity: 1;
  }

  &[data-active='true'] {
    background: linear-gradient(90deg, var(--brand-soft), transparent);
    box-shadow: inset calc(var(--border-width) * 2) 0 0 var(--brand);
    color: var(--text);
  }

  & [data-muted] {
    color: var(--muted);
  }

  &:hover [data-muted],
  &[data-active='true'] [data-muted] {
    color: inherit;
  }

  &[data-dragging='true'] {
    opacity: 0.5;
  }

  &[data-drop='before']::before,
  &[data-drop='after']::after {
    content: '';
    position: absolute;
    right: var(--space-1);
    left: calc(var(--space-1) + (${({ $level }) => $level} - 1) * var(--layout-tree-indent));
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

export const TreeToggle = styled.span`
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: var(--icon-size-md);
  height: var(--icon-size-md);
  color: var(--muted);

  & > svg {
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
    transition: transform var(--duration-fast) var(--ease-out);
  }

  &[data-expanded='true'] > svg {
    transform: rotate(90deg);
  }
`;

export const TreeIcon = styled.span`
  display: inline-flex;
  flex: none;
  color: var(--muted);

  & > svg {
    width: var(--icon-size-md);
    height: var(--icon-size-md);
  }
`;

export const TreeLabel = styled.span`
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const TreeTrailing = styled.span`
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: var(--space-1);
`;

export const TreeHandle = styled.span`
  display: inline-flex;
  flex: none;
  color: var(--muted);
  opacity: 0;
  cursor: grab;
  transition: opacity var(--duration-fast) var(--ease-out);

  & > svg {
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
  }
`;
