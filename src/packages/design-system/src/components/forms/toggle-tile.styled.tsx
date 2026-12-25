import { css, styled } from 'next-yak';

import { focusRingInset } from '../../styles/focus';

export const ToggleTileRoot = styled.div<{ $isPressed: boolean }>`
  display: flex;
  flex-direction: column;
  min-width: 0;
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
  transition: var(--transition-colors);

  ${({ $isPressed }) =>
    $isPressed &&
    css`
      border-color: var(--accent);
      background: var(--accent-soft);
    `}
`;

export const ToggleTileButton = styled.button`
  position: relative;
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-1-5);
  min-height: var(--space-16);
  padding: var(--space-3) var(--space-2);
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--text);
  font: inherit;
  cursor: pointer;
  touch-action: manipulation;
  ${focusRingInset};

  &:hover {
    background: var(--hover);
  }
`;

export const ToggleTileCheck = styled.span<{ $isShown: boolean }>`
  position: absolute;
  top: var(--space-1-5);
  right: var(--space-1-5);
  display: grid;
  visibility: hidden;
  place-items: center;
  width: var(--space-4);
  height: var(--space-4);
  border-radius: var(--radius-full);
  background: var(--accent);
  color: var(--on-accent);

  & svg {
    width: var(--icon-size-xs);
    height: var(--icon-size-xs);
  }

  ${({ $isShown }) =>
    $isShown &&
    css`
      visibility: visible;
    `}
`;

export const ToggleTileIcon = styled.span<{ $isPressed: boolean }>`
  display: inline-flex;
  color: var(--muted);

  & svg {
    width: var(--icon-size-lg);
    height: var(--icon-size-lg);
  }

  ${({ $isPressed }) =>
    $isPressed &&
    css`
      color: var(--accent-text);
    `}
`;

export const ToggleTileName = styled.span`
  max-width: 100%;
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-medium);
  line-height: var(--line-height-snug);
  text-align: center;
  overflow-wrap: anywhere;
`;

export const ToggleTileFooter = styled.div`
  display: flex;
  justify-content: center;
  padding: var(--space-2) 0 var(--space-1);
  border-top: var(--border-width) solid var(--border);
`;
