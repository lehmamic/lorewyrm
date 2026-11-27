import { css, styled } from 'next-yak';
import { fieldBase } from '../../styles/field';
import { fieldSizeStyles } from './field-size-styles';

export const StyledInput = styled.input`
  ${fieldBase};
  ${fieldSizeStyles};
`;

export const InputGroup = styled.div<{ $disabled?: boolean }>`
  ${fieldBase};
  ${fieldSizeStyles};
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding-block: 0;
  color: var(--muted);
  cursor: text;

  &:focus-within {
    border-color: var(--accent);
    box-shadow: var(--focus-halo);
  }

  &:has([aria-invalid='true']) {
    border-color: var(--danger);
  }

  &:has([aria-invalid='true']):focus-within {
    box-shadow: 0 0 0 3px var(--danger-soft);
  }

  ${({ $disabled }) =>
    $disabled &&
    css`
      opacity: 0.55;
      cursor: not-allowed;
    `}

  & > svg {
    flex: none;
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
  }
`;

export const GroupedInput = styled.input`
  flex: 1;
  min-width: 0;
  align-self: stretch;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--text);
  font: inherit;
  outline: none;

  &::placeholder {
    color: var(--muted);
  }

  &:disabled {
    cursor: not-allowed;
  }

  &::-webkit-search-cancel-button {
    display: none;
  }
`;

export const Adornment = styled.span`
  display: inline-flex;
  flex: none;
  align-items: center;
  color: var(--muted);

  & > svg {
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
  }
`;
