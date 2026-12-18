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

export const EncounterLink = styled(Link)`
  display: flex;
  align-items: flex-start;
  gap: var(--space-2-5);
  padding: var(--space-2) var(--space-2-5);
  border-radius: var(--radius-md);
  color: var(--text);
  text-decoration: none;
  transition: var(--transition-colors);

  & > :first-child {
    margin-top: var(--space-1-5);
  }

  &:hover {
    background: var(--hover);
  }

  &[aria-current='page'] {
    background: var(--active);
  }

  &:focus-visible {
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
