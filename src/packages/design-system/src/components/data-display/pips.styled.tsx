import { css, styled } from 'next-yak';

import { focusRing } from '../../styles/focus';

const pip = css`
  display: grid;
  flex: none;
  place-items: center;
  width: var(--space-7);
  height: var(--space-7);
  padding: 0;
  border: var(--border-width) solid var(--border-strong);
  border-radius: var(--radius-sm);
  background: var(--surface-2);
  color: var(--accent-text);

  & svg {
    width: var(--icon-size-md);
    height: var(--icon-size-md);
  }
`;

export const PipsRoot = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
`;

export const PipsHeader = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-0-5) var(--space-3);
  font-size: var(--font-size-sm);
`;

export const PipsLabel = styled.span`
  color: var(--text);
  font-weight: var(--font-weight-medium);
  overflow-wrap: anywhere;

  /* Room for the target of the link, so that it ends above the controls below. */
  @media (pointer: coarse) {
    &:has(button, a) {
      padding-block-end: calc((var(--space-12) - var(--space-1) - 1lh) / 2 - var(--space-2));
    }
  }
`;

export const PipsValue = styled.span`
  color: var(--muted);
  font-variant-numeric: tabular-nums;
`;

export const PipsNote = styled.div`
  color: var(--muted);
  font-size: var(--font-size-sm);
  overflow-wrap: anywhere;
`;

export const PipList = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
`;

export const Pip = styled.span`
  ${pip};

  &[data-used] {
    border-color: var(--accent);
    background: var(--accent-soft);
  }
`;

export const PipButton = styled.button`
  ${pip};
  ${focusRing};

  cursor: pointer;
  transition: var(--transition-colors);

  @media (pointer: coarse) {
    width: calc(var(--space-12) - var(--space-1));
    height: calc(var(--space-12) - var(--space-1));
  }

  &:hover {
    border-color: var(--accent);
  }

  &[aria-checked='true'] {
    border-color: var(--accent);
    background: var(--accent-soft);
  }
`;
