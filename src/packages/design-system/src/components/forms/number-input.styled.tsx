import { styled } from 'next-yak';

import { fieldBase } from '../../styles/field';
import { focusRingInset } from '../../styles/focus';
import { fieldSizeStyles } from './field-size-styles';

export const NumberGroup = styled.div`
  ${fieldBase};
  ${fieldSizeStyles};
  display: inline-flex;
  align-items: stretch;
  width: auto;
  padding: 0;
  overflow: hidden;

  &:focus-within {
    border-color: var(--accent);
    box-shadow: var(--focus-halo);
  }

  &:has([aria-invalid='true']) {
    border-color: var(--danger);
  }

  &:has([aria-invalid='true']):focus-within {
    box-shadow: var(--focus-halo-danger);
  }
`;

export const NumberField = styled.input`
  flex: 1 1 7ch;
  width: 7ch;
  min-width: 0;
  padding: 0 var(--space-1);
  border: 0;
  background: transparent;
  color: var(--text);
  font: inherit;
  font-variant-numeric: tabular-nums;
  text-align: center;
  outline: none;
  appearance: textfield;

  &::-webkit-outer-spin-button,
  &::-webkit-inner-spin-button {
    margin: 0;
    appearance: none;
  }

  &:disabled {
    cursor: not-allowed;
  }
`;

export const StepButton = styled.button`
  display: grid;
  flex: none;
  place-items: center;
  min-width: var(--space-6);
  aspect-ratio: 1;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--muted);
  cursor: pointer;
  transition: var(--transition-colors);
  ${focusRingInset};

  &:first-child {
    border-right: var(--border-width) solid var(--border);
  }

  &:last-child {
    border-left: var(--border-width) solid var(--border);
  }

  &:hover:not(:disabled, [aria-disabled='true']) {
    background: var(--hover);
    color: var(--text);
  }

  &:disabled,
  &[aria-disabled='true'] {
    opacity: 0.4;
    cursor: not-allowed;
  }

  & > svg {
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
  }
`;
