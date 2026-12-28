import { styled } from 'next-yak';

export const OpenPointList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const OpenPointButton = styled.button`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-1);
  width: 100%;
  min-height: var(--control-height-md);
  padding: var(--space-2) var(--space-3);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--surface);
  color: var(--text);
  font: inherit;
  font-size: var(--font-size-sm);
  text-align: left;
  overflow-wrap: anywhere;
  cursor: pointer;

  &:hover {
    border-color: var(--border-strong);
    background: var(--hover);
  }

  &:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
`;

export const OpenPointStep = styled.span`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  color: var(--accent-text);

  & svg {
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
  }
`;

export const OpenPointMessage = styled.span`
  color: var(--text-2);
`;
