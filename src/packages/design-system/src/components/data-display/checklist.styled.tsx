import { css, styled } from 'next-yak';

import { ChecklistItemState } from './checklist-item-state';

export const ChecklistRoot = styled.ul`
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const ChecklistRow = styled.li<{ $state: ChecklistItemState }>`
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-3) 0;
  border-bottom: var(--border-width) solid var(--border);

  &:last-child {
    border-bottom: 0;
  }

  ${({ $state }) =>
    $state === ChecklistItemState.Planned &&
    css`
      color: var(--muted);
    `}
`;

export const ChecklistMarker = styled.span<{ $state: ChecklistItemState }>`
  display: grid;
  flex: none;
  place-items: center;
  width: var(--icon-size-lg);
  height: var(--icon-size-lg);
  border: var(--border-width-thick) solid var(--border-strong);
  border-radius: var(--radius-full);
  color: var(--on-accent);

  & svg {
    width: var(--icon-size-xs);
    height: var(--icon-size-xs);
  }

  ${({ $state }) =>
    $state === ChecklistItemState.Done &&
    css`
      border-color: var(--success);
      background: var(--success);
    `}

  ${({ $state }) =>
    $state === ChecklistItemState.Planned &&
    css`
      border-style: dashed;
      color: var(--muted);
    `}
`;

export const ChecklistText = styled.span`
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--space-0-5);
  min-width: 0;
  font-size: var(--font-size-sm);
`;

export const ChecklistTitle = styled.span<{ $state: ChecklistItemState }>`
  font-weight: var(--font-weight-medium);

  ${({ $state }) =>
    $state === ChecklistItemState.Done &&
    css`
      color: var(--muted);
      text-decoration: line-through;
    `}
`;

export const ChecklistDescription = styled.span`
  color: var(--muted);
  font-size: var(--font-size-xs);
`;
