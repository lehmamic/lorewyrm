import { styled } from 'next-yak';

import { focusRing } from '../../styles/focus';

export const ClearButton = styled.button`
  display: inline-grid;
  flex: none;
  place-items: center;
  width: var(--control-height-xs);
  height: var(--control-height-xs);
  margin-right: calc(var(--space-1) * -1);
  padding: 0;
  border: 0;
  border-radius: var(--radius-full);
  background: transparent;
  color: var(--muted);
  cursor: pointer;
  transition: var(--transition-colors);
  ${focusRing};

  &:hover {
    background: var(--hover);
    color: var(--text);
  }

  & > svg {
    width: var(--icon-size-xs);
    height: var(--icon-size-xs);
  }
`;
