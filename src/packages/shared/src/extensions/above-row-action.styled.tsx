import { styled } from 'next-yak';

// Why: the link of a row covers the whole row, other controls in it must lie above.
export const AboveRowAction = styled.div`
  position: relative;
  z-index: 1;
  width: fit-content;
`;
