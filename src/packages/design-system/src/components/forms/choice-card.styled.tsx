import { styled } from 'next-yak';
import { RadioGroup } from 'radix-ui';

import { focusRing } from '../../styles/focus';

export const ChoiceCardGroupRoot = styled(RadioGroup.Root)`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(calc(var(--space-12) * 4), 1fr));
  gap: var(--space-3);
`;

export const ChoiceCardItem = styled(RadioGroup.Item)`
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
  padding: var(--space-4);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
  color: var(--text);
  text-align: left;
  cursor: pointer;
  transition: var(--transition-colors);
  ${focusRing};

  &:hover:not(:disabled, [aria-disabled='true']) {
    border-color: var(--border-strong);
    background: var(--hover);
  }

  &[data-state='checked'] {
    border-color: var(--accent);
    background: var(--accent-soft);
  }

  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  &[aria-disabled='true'] {
    border-style: dashed;
    color: var(--text-2);
    cursor: not-allowed;
  }
`;

export const ChoiceCardIcon = styled.span`
  display: grid;
  flex: none;
  place-items: center;
  width: var(--control-height-md);
  height: var(--control-height-md);
  border-radius: var(--radius-sm);
  background: var(--surface-3);
  color: var(--accent-text);

  & svg {
    width: var(--icon-size-md);
    height: var(--icon-size-md);
  }
`;

export const ChoiceCardImage = styled.img`
  flex: none;
  width: var(--space-12);
  height: var(--space-12);
  border-radius: var(--radius-sm);
  object-fit: cover;
  object-position: top;
`;

export const ChoiceCardIndicator = styled(RadioGroup.Indicator)`
  display: grid;
  flex: none;
  place-items: center;
  width: var(--control-height-xs);
  height: var(--control-height-xs);
  margin-left: auto;
  border-radius: var(--radius-full);
  background: var(--accent);
  color: var(--on-accent);

  & svg {
    width: var(--icon-size-xs);
    height: var(--icon-size-xs);
  }
`;

export const ChoiceCardText = styled.span`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  min-width: 0;
`;

export const ChoiceCardTitle = styled.span`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-semibold);
`;

export const ChoiceCardDescription = styled.span`
  color: var(--muted);
  font-size: var(--font-size-xs);
  line-height: var(--line-height-snug);
`;
