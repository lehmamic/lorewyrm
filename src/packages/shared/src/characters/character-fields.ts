import { graphql } from 'react-relay';

void graphql`
  fragment characterFields on Character {
    ...characterCard_character
    ...characterMenu_character
    ...characterHistory_character
  }
`;
