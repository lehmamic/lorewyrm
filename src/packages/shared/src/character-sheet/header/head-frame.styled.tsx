import { css, styled } from 'next-yak';

export const headFrame = css`
  min-width: 0;
  padding: var(--space-3) var(--space-4);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-lg);
  background: var(--surface);
`;

export const HeadFrame = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  ${headFrame};

  & > * + * {
    padding-top: var(--space-3);
    border-top: var(--border-width) solid var(--divider);
  }
`;
