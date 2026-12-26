import { styled } from 'next-yak';
import { Link } from 'react-router';

export const EntryTextLink = styled(Link)`
  &[data-quiet] {
    border-radius: var(--radius-xs);
    color: inherit;
    text-decoration: underline;
    text-decoration-style: dotted;
    text-decoration-color: var(--muted);
    text-underline-offset: var(--underline-offset);
  }

  &[data-quiet]:hover {
    color: var(--accent-text);
    text-decoration-color: currentcolor;
  }
`;

export const EntryPeekButton = styled.button`
  padding: 0;
  border: 0;
  border-radius: var(--radius-xs);
  background: none;
  color: var(--accent-text);
  font: inherit;
  text-align: left;
  text-decoration: underline;
  text-decoration-color: var(--accent-soft);
  text-underline-offset: var(--underline-offset);
  cursor: pointer;
  transition: var(--transition-colors);

  &:hover {
    text-decoration-color: currentcolor;
  }

  &:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }

  &[data-quiet] {
    color: inherit;
    text-decoration-style: dotted;
    text-decoration-color: var(--muted);
  }

  &[data-quiet]:hover {
    color: var(--accent-text);
    text-decoration-color: currentcolor;
  }
`;
