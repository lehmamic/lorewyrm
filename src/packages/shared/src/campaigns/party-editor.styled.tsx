import { styled } from 'next-yak';

export const PartyEditorRoot = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
`;

export const PlayerInputRow = styled.form`
  display: flex;
  gap: var(--space-2);
`;

export const PlayerList = styled.ul`
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
`;
