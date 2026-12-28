import { graphql } from 'react-relay';

void graphql`
  fragment sessionRunFields on Session {
    ...useSessionPath_session
    ...useSessionNotes_session
    ...useSessionNpcs_session
    ...useSessionPresence_session
    ...useSessionFights_session
    ...initiativeTab_session
  }
`;
