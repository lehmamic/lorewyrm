import { styled } from 'next-yak';

export const EntryNameCell = styled.span`
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-1) var(--space-2);
  max-width: 100%;
`;

export const EntryNameLink = styled.span`
  min-width: 0;

  & a {
    border-radius: var(--radius-xs);
    color: var(--text);
    font-weight: var(--font-weight-semibold);
    text-decoration: none;
  }

  & a:hover {
    color: var(--accent-text);
    text-decoration: underline;
    text-underline-offset: var(--underline-offset);
  }

  & a:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
`;
