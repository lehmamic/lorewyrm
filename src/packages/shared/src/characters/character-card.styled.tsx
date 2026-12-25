import { styled } from 'next-yak';

export const CharacterHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  min-width: 0;
`;

export const CharacterName = styled.div`
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;

  a {
    color: var(--text);
    text-decoration: none;
  }

  a:hover {
    text-decoration: underline;
  }
`;

export const CharacterFooter = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  min-height: var(--space-8);
`;
