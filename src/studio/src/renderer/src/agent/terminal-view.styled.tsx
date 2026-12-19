import { styled } from 'next-yak';

export const TerminalRoot = styled.div`
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  padding: var(--space-2) 0 var(--space-2) var(--space-3);
  background: var(--bg);

  & .xterm {
    height: 100%;
  }
`;
