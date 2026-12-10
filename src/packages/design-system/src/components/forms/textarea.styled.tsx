import { css, styled } from 'next-yak';

import { fieldBase } from '../../styles/field';

export const StyledTextarea = styled.textarea<{ $autoResize?: boolean; $minRows: number }>`
  ${fieldBase};
  display: block;
  min-height: calc(${({ $minRows }) => $minRows} * 1lh + var(--space-1-5) * 2 + var(--border-width) * 2);
  line-height: var(--line-height-normal);
  resize: vertical;

  ${({ $autoResize }) =>
    $autoResize &&
    css`
      field-sizing: content;
      max-height: 60vh;
      resize: none;
    `}
`;
