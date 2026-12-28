import { styled } from 'next-yak';
import { Link } from 'react-router';

export const RunSection = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;
`;

export const Presence = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;

  @media (pointer: coarse) {
    & button {
      justify-content: center;
      min-width: calc(var(--space-12) - var(--space-1));
      min-height: calc(var(--space-12) - var(--space-1));
    }
  }
`;

export const RunCards = styled.ul`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 20rem), 1fr));
  gap: var(--space-4);
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const RunCardRoot = styled.li`
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
  padding: var(--space-4);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-lg);
  background: var(--surface);
  transition: var(--transition-colors);

  &:hover {
    border-color: var(--border-strong);
    background: var(--surface-2);
  }

  &:has(a[aria-current]) {
    border-color: var(--accent);
    background: var(--accent-soft);
  }

  &:has(a:focus-visible) {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
`;

export const RunCardHeader = styled.div`
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-width: 0;

  & > svg {
    flex: none;
    width: var(--icon-size-md);
    height: var(--icon-size-md);
    margin-inline-start: auto;
    color: var(--accent-text);
  }
`;

export const RunCardTitle = styled.div`
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow-wrap: anywhere;
`;

export const RunCardLink = styled(Link)`
  color: var(--text);
  text-decoration: none;

  &::after {
    position: absolute;
    border-radius: inherit;
    content: '';
    inset: 0;
  }

  &:focus-visible {
    outline: none;
  }
`;

export const RunCardDetail = styled.span`
  color: var(--text-2);
  font-size: var(--font-size-sm);
`;
