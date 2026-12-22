import { styled } from 'next-yak';

import { mainArea } from '@lorewyrm/design-system';

export const ContentsRoot = styled.nav`
  position: sticky;
  top: calc(var(--layout-shell-top-height) + var(--space-4));
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
  max-height: calc(100dvh - var(--layout-shell-top-height) - var(--space-8));
  overflow-y: auto;

  @container ${mainArea.belowLarge} {
    display: none;
  }
`;

export const ContentsList = styled.ul`
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  border-left: var(--border-width) solid var(--border);
  list-style: none;
`;

export const ContentsButton = styled.button`
  width: 100%;
  padding: var(--space-1-5) var(--space-3);
  border: 0;
  border-radius: var(--radius-sm);
  background: none;
  color: var(--text-2);
  font: inherit;
  font-size: var(--font-size-sm);
  text-align: left;
  overflow-wrap: anywhere;
  cursor: pointer;
  transition: var(--transition-colors);

  &[data-nested] {
    padding-left: var(--space-6);
    color: var(--muted);
  }

  &:hover {
    background: var(--hover);
    color: var(--text);
  }

  &:focus-visible {
    outline-offset: calc(var(--focus-ring-width) * -1);
  }
`;
