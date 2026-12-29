import { graphql } from 'react-relay';

void graphql`
  fragment characterSecretFields on CharacterSecret {
    id
    title
    text
    isReleased
    viewerIsAuthor
    viewerCanRelease
  }
`;
