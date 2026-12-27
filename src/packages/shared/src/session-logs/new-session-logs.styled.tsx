import { styled } from 'next-yak';
import { Link } from 'react-router';

export const NewLogRow = styled.li`
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: var(--space-2-5);
  padding: var(--space-2) var(--space-2-5);
  border-radius: var(--radius-md);
  transition: var(--transition-colors);

  &:hover {
    background: var(--hover);
  }
`;

export const NewLogIcon = styled.span`
  display: flex;
  flex: none;
  margin-top: var(--space-0-5);
  color: var(--muted);

  & > svg {
    width: var(--space-4);
    height: var(--space-4);
  }
`;

export const NewLogText = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--space-1);
  min-width: 0;
  overflow-wrap: anywhere;
`;

/* Its overlay makes the whole row the link, while the preview stays out of the name. */
export const NewLogLink = styled(Link)`
  display: flex;
  flex-direction: column;
  color: var(--text);
  text-decoration: none;

  &::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: var(--radius-md);
  }

  &:focus-visible {
    outline: none;
  }

  &:focus-visible::after {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
`;
