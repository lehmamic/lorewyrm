import { styled } from 'next-yak';

import { Card, mainArea } from '@lorewyrm/design-system';

export const HazardCard = styled(Card)`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
  padding: var(--space-3) var(--space-4);
  scroll-margin: calc(var(--layout-shell-top-height) + var(--space-12) * 2) 0 var(--space-5);

  &:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
`;

export const HazardHeader = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-2);

  @media (pointer: coarse) {
    & > button {
      min-width: calc(var(--space-12) - var(--space-1));
      min-height: calc(var(--space-12) - var(--space-1));
    }
  }
`;

export const HazardTitle = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 var(--space-2);
  min-width: 0;
  padding-top: var(--space-1);
`;

export const HazardControls = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2) var(--space-4);
`;

export const HazardInitiative = styled.div`
  width: calc(var(--space-12) * 2.75);
`;

export const HazardBody = styled.div`
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: var(--space-3);
  min-width: 0;

  @container ${mainArea.large} {
    max-width: var(--layout-content-max);
  }
`;

export const HazardLevel = styled.div`
  max-width: var(--dialog-width-sm);
`;

export const HazardNoteText = styled.p`
  margin: 0;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
`;

export const HazardToggle = styled.button`
  display: flex;
  align-self: flex-start;
  align-items: center;
  gap: var(--space-1-5);
  min-height: var(--control-height-sm);
  padding: 0;
  border: 0;
  border-radius: var(--radius-xs);
  background: none;
  color: var(--text-2);
  font: inherit;
  font-size: var(--font-size-sm);
  text-align: left;
  cursor: pointer;
  transition: var(--transition-colors);

  &:hover {
    color: var(--text);
  }

  &:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }

  & > svg {
    flex: none;
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
    color: var(--muted);
    transition: transform var(--duration-fast) var(--ease-out);
  }

  &[aria-expanded='true'] > svg {
    transform: rotate(90deg);
  }

  @media (pointer: coarse) {
    min-height: calc(var(--space-12) - var(--space-1));
  }

  @media (prefers-reduced-motion: reduce) {
    & > svg {
      transition: none;
    }
  }
`;
