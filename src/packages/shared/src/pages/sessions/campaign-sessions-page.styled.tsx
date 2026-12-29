import { styled } from 'next-yak';
import { Link } from 'react-router';

export const SessionGroup = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
`;

export const NewSessionActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
`;

export const BackToCalendar = styled(Link)`
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  gap: var(--space-1-5);
  min-height: var(--control-height-md);
  border-radius: var(--radius-xs);
  color: var(--accent-text);
  font-size: var(--font-size-sm);
  text-decoration: none;

  &:hover {
    color: var(--accent-hover);
  }

  &:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }

  & > svg {
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
  }
`;
