import { graphql } from 'react-relay';

void graphql`
  fragment sessionRunFields on Session {
    ...useSessionPath_session
    ...sessionNotesProvider_session
    ...useSessionNpcs_session
    ...useSessionPresence_session
    ...useSessionFights_session
    ...initiativeTab_session
  }
`;
