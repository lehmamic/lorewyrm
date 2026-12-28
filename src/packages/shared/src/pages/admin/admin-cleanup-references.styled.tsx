import { styled } from 'next-yak';
import { Link } from 'react-router';

export const CleanupLink = styled(Link)`
  border-radius: var(--radius-xs);
  color: var(--accent-text);
  text-underline-offset: var(--underline-offset);

  &:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
`;
