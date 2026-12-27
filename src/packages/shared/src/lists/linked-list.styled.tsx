import { css, styled } from 'next-yak';

const focusRing = css`
  &:focus-visible {
    border-radius: var(--radius-xs);
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
`;

export const LinkedRoot = styled.section`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-3);
  min-width: 0;
  ${focusRing};

  & > :not(button) {
    align-self: stretch;
  }
`;

export const LinkedItems = styled.ul`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const LinkedItem = styled.li`
  display: flex;
  align-items: flex-start;
  gap: var(--space-2);
  ${focusRing};

  @media (pointer: coarse) {
    gap: var(--space-3);

    & button {
      width: calc(var(--space-12) - var(--space-1));
      height: calc(var(--space-12) - var(--space-1));
    }
  }
`;

export const LinkedFacts = styled.div`
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 var(--space-3);
  min-width: 0;
  min-height: var(--control-height-sm);
`;

export const LinkedTitle = styled.span`
  display: flex;
  flex: 1 1 calc(var(--space-12) * 2);
  gap: var(--space-2);
  min-width: 0;
  overflow-wrap: anywhere;

  & a {
    min-width: 0;
    color: var(--accent-text);
  }

  & > svg {
    flex: none;
    width: var(--icon-size-sm);
    height: 1lh;
    color: var(--muted);
  }
`;

export const LinkedDetail = styled.span`
  min-width: 0;
  color: var(--muted);
  font-size: var(--font-size-sm);
  overflow-wrap: anywhere;
`;
