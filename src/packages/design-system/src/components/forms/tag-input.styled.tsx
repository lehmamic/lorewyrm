import { styled } from 'next-yak';

import { fieldBase } from '../../styles/field';

export const TagInputRoot = styled.div`
  ${fieldBase};
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-1-5);
  min-height: var(--control-height-md);
  padding: var(--space-1) var(--space-2);
  cursor: text;

  &:focus-within {
    border-color: var(--accent);
    box-shadow: var(--focus-halo);
  }

  &:has([aria-invalid='true']) {
    border-color: var(--danger);
  }

  &:has(input:disabled) {
    opacity: 0.55;
    cursor: not-allowed;
  }
`;

export const TagInputField = styled.input`
  flex: 1;
  min-width: calc(var(--space-6) * 4);
  padding: var(--space-1) 0;
  border: 0;
  background: transparent;
  color: var(--text);
  font: inherit;
  outline: none;

  @media (pointer: coarse) {
    min-height: calc(var(--space-12) - var(--space-1));
  }

  &::placeholder {
    color: var(--muted);
  }
`;
