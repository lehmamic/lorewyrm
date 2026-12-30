import { styled } from 'next-yak';

import { LootName } from '../loot/loot.styled';

export const CombatantLootToggle = styled.button`
  display: flex;
  align-items: center;
  gap: var(--space-1-5);
  max-width: 100%;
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
`;

export const CombatantLootSummary = styled.span`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const CombatantLootItems = styled.div`
  padding: var(--space-1) 0 0 calc(var(--icon-size-sm) + var(--space-1-5));
  font-size: var(--font-size-sm);

  & ${LootName} {
    flex: 0 1 auto;
  }
`;
