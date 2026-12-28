import { css, styled } from 'next-yak';
import { Link } from 'react-router';

import { quietLink } from '@lorewyrm/design-system';

const entryLink = css`
  border-radius: var(--radius-xs);
  color: var(--accent-text);
  text-decoration: underline;
  text-decoration-color: var(--accent-soft);
  text-underline-offset: var(--underline-offset);
  transition: var(--transition-colors);

  &:hover {
    text-decoration-color: currentcolor;
  }

  &:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }

  &[data-quiet] {
    ${quietLink};
  }
`;

export const EntryTextLink = styled(Link)`
  ${entryLink};
`;

export const EntryPeekButton = styled.button`
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  text-align: left;
  cursor: pointer;
  ${entryLink};
`;
