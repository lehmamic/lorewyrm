import { styled } from 'next-yak';
import { RadioGroup } from 'radix-ui';

export const ChoiceCardGroupRoot = styled(RadioGroup.Root)`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(calc(var(--space-12) * 4), 1fr));
  gap: var(--space-3);
`;

export const ChoiceCardFrame = styled.div`
  position: relative;
  display: flex;
  min-width: 0;
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
  color: var(--text);
  text-align: left;
  transition: var(--transition-colors);

  &:has(> [role='radio']:focus-visible) {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }

  &:hover:not(:has(> [role='radio']:disabled, > [role='radio'][aria-disabled='true'])) {
    border-color: var(--border-strong);
    background: var(--hover);
  }

  &:has(> [role='radio'][data-state='checked']) {
    border-color: var(--accent);
    background: var(--accent-soft);
  }

  &:has(> [role='radio']:disabled) {
    opacity: 0.55;
  }

  &:has(> [role='radio'][aria-disabled='true']) {
    border-style: dashed;
    color: var(--text-2);
  }
`;

export const ChoiceCardLabel = styled.label`
  display: flex;
  flex: 1;
  align-items: flex-start;
  gap: var(--space-3);
  min-width: 0;
  padding: var(--space-4);
  padding-right: calc(var(--space-4) + var(--control-height-xs) + var(--space-3));
  cursor: pointer;
  user-select: none;

  &:has(+ :disabled, + [aria-disabled='true']) {
    cursor: not-allowed;
  }
`;

export const ChoiceCardItem = styled(RadioGroup.Item)`
  position: absolute;
  top: var(--space-4);
  right: var(--space-4);
  width: var(--control-height-xs);
  height: var(--control-height-xs);
  padding: 0;
  border: 0;
  border-radius: var(--radius-full);
  background: transparent;
  cursor: pointer;
  outline: none;

  &:disabled,
  &[aria-disabled='true'] {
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

  ${ChoiceCardFrame}:hover &,
  ${ChoiceCardFrame}:has(> [role='radio'][data-state='checked']) & {
    color: var(--text-2);
  }
`;
