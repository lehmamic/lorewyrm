import { styled } from 'next-yak';
import { Link } from 'react-router';

export const EncounterItems = styled.ul`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const EncounterItem = styled.li`
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  border-radius: var(--radius-md);
  transition: var(--transition-colors);

  &:hover {
    background: var(--hover);
  }

  &:has(> a[aria-current='page']) {
    background: var(--active);
  }
`;

export const EncounterLink = styled(Link)`
  display: flex;
  align-items: flex-start;
  gap: var(--space-2-5);
  padding: var(--space-2) var(--space-2-5);
  color: var(--text);
  text-decoration: none;

  & > :first-child {
    margin-top: var(--space-1-5);
  }

  &::after {
    position: absolute;
    inset: 0;
    border-radius: var(--radius-md);
    content: '';
  }

  &:focus-visible {
    outline: none;
  }

  &:focus-visible::after {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
`;

export const EncounterLinkText = styled.span`
  display: flex;
  flex-direction: column;
  min-width: 0;
`;

export const EncounterLinkTitle = styled.span`
  overflow-wrap: anywhere;
  font-size: var(--font-size-md);
  font-weight: var(--font-weight-medium);
`;

export const EncounterLinkMeta = styled.span`
  color: var(--muted);
  font-size: var(--font-size-sm);
`;

export const EncounterPlayed = styled.span`
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  color: var(--text-2);
  font-size: var(--font-size-sm);

  & > svg {
    flex: none;
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
  }
`;

export const EncounterTargets = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0 var(--space-3);
  margin-top: calc(-1 * var(--space-1));
  padding: 0 var(--space-2-5) var(--space-2) calc(var(--space-2-5) * 2 + var(--space-2));

  & > a {
    position: relative;
    z-index: 1;
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    min-width: 0;
    min-height: var(--space-6);
    border-radius: var(--radius-xs);
    color: var(--accent-text);
    font-size: var(--font-size-sm);
    overflow-wrap: anywhere;
    text-decoration: none;
  }

  & > a:hover {
    text-decoration: underline;
  }

  & > a:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }

  & svg {
    flex: none;
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
  }
`;
