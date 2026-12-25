import { styled } from 'next-yak';

export const PrintSectionHeading = styled.h3`
  padding: var(--print-header-padding, 0);
  background: var(--print-header-bg, transparent);
  color: var(--print-header-text, var(--print-ink));
  font-family: var(--print-heading-font);
  font-size: max(var(--print-font-size-min), 1.17em);
`;
