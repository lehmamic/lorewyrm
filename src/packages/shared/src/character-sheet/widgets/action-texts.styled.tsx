import { styled } from 'next-yak';

export const ExplainedNames = styled.span`
  & button {
    text-decoration: underline dotted var(--muted);
    text-underline-offset: var(--underline-offset);
  }
`;

export const NameWithMarks = styled.span`
  min-width: 0;
  overflow-wrap: anywhere;
`;

export const MarkStar = styled.span`
  display: inline-flex;
  margin-left: var(--space-1-5);
  color: var(--accent-text);
  vertical-align: middle;

  & button {
    display: inline-flex;
    color: inherit;
  }

  & svg {
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
    fill: currentcolor;
  }

  @media (pointer: coarse) {
    & button {
      position: relative;
    }

    & button::after {
      content: '';
      position: absolute;
      top: 50%;
      left: 50%;
      width: calc(var(--space-12) - var(--space-1));
      height: calc(var(--space-12) - var(--space-1));
      transform: translate(-50%, -50%);
    }
  }
`;
