import { styled } from 'next-yak';

export const OpenPointList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const OpenPointButton = styled.button`
  min-height: var(--control-height-sm);
  padding: var(--space-1) 0;
  border: 0;
  border-radius: var(--radius-xs);
  background: none;
  color: var(--accent-text);
  font: inherit;
  font-size: var(--font-size-sm);
  text-align: left;
  text-decoration: underline;
  text-underline-offset: var(--underline-offset);
  cursor: pointer;

  &:hover {
    color: var(--accent-hover);
  }

  &:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
`;
