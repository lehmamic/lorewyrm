import { styled } from 'next-yak';

export const PrintMarkRoot = styled.svg`
  flex: none;
  width: 1em;
  height: 1em;
  fill: none;
  stroke: var(--print-ink);
  vertical-align: -0.125em;
`;

export const PrintMarkInk = styled.g`
  fill: var(--print-ink);
  stroke: none;
`;
