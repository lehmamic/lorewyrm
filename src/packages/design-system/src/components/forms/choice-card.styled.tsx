import { css, styled } from 'next-yak';
import { Checkbox, RadioGroup } from 'radix-ui';

export const ChoiceCardGroupRoot = styled(RadioGroup.Root)`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(calc(var(--space-12) * 4), 1fr));
  gap: var(--space-3);
`;

export const ChoiceCardFrame = styled.div<{ $isWide: boolean }>`
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
  color: var(--text);
  text-align: left;
  transition: var(--transition-colors);

  ${({ $isWide }) =>
    $isWide &&
    css`
      grid-column: 1 / -1;
    `}

  &:has(> [data-choice-control]:focus-visible) {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }

  &:hover:not(:has(> [data-choice-control]:is(:disabled, [aria-disabled='true'], [data-state='checked']))) {
    border-color: var(--border-strong);
    background: var(--hover);
  }

  &:has(> [data-choice-control][data-state='checked']) {
    border-color: var(--accent);
    background: var(--accent-soft);
  }

  /* The footer stays readable, its buttons work on a disabled card too. */
  &:has(> [data-choice-control]:disabled) > :is(label, [data-choice-control]) {
    opacity: 0.55;
  }

  &:has(> [data-choice-control][aria-disabled='true']) {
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

const control = css`
  position: absolute;
  top: var(--space-4);
  right: var(--space-4);
  display: grid;
  place-items: center;
  width: var(--control-height-xs);
  height: var(--control-height-xs);
  padding: 0;
  border: var(--border-width-thick) solid var(--border-strong);
  background: var(--surface);
  cursor: pointer;
  outline: none;

  &[data-state='checked'] {
    border-color: transparent;
    background: var(--accent);
  }

  &:disabled,
  &[aria-disabled='true'] {
    cursor: not-allowed;
  }

  &[aria-disabled='true'] {
    border-style: dashed;
  }
`;

export const ChoiceCardItem = styled(RadioGroup.Item)`
  ${control};
  border-radius: var(--radius-full);
`;

export const ChoiceCardBox = styled(Checkbox.Root)`
  ${control};
  border-radius: var(--radius-xs);
`;

const indicator = css`
  display: grid;
  place-items: center;
  color: var(--on-accent);

  & svg {
    width: var(--icon-size-xs);
    height: var(--icon-size-xs);
  }
`;

export const ChoiceCardIndicator = styled(RadioGroup.Indicator)`
  ${indicator};
`;

export const ChoiceCardBoxIndicator = styled(Checkbox.Indicator)`
  ${indicator};
`;

export const ChoiceCardFooter = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-2);
  min-width: 0;
  padding: 0 var(--space-4) var(--space-3);
`;

export const ChoiceCardFacts = styled.span`
  color: var(--text-2);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-medium);
  line-height: var(--line-height-snug);
  overflow-wrap: anywhere;
`;

export const ChoiceCardNote = styled.span`
  color: var(--accent-text);
  font-size: var(--font-size-xs);
  line-height: var(--line-height-snug);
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

export const ChoiceCardText = styled.span`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  min-width: 0;
  overflow-wrap: anywhere;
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
  ${ChoiceCardFrame}:has(> [data-choice-control][data-state='checked']) & {
    color: var(--text-2);
  }
`;
