import { styled } from 'next-yak';

export const StatblockItems = styled.ul`
  display: flex;
  flex-direction: column;
  gap: var(--space-0-5);
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const StatblockItem = styled.li`
  & > a {
    display: flex;
    flex-direction: column;
    gap: var(--space-0-5);
    padding: var(--space-2) var(--space-2-5);
    border-radius: var(--radius-sm);
    color: var(--text);
    font-weight: var(--font-weight-semibold);
    overflow-wrap: anywhere;
    text-decoration: none;
    transition: var(--transition-colors);
  }

  & > a:hover {
    background: var(--surface-2);
  }

  & > a[aria-current='page'] {
    background: var(--accent-soft);
    color: var(--accent-text);
  }

  & > a:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
`;

export const StatblockItemDetail = styled.span`
  color: var(--text-2);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-regular);
`;
