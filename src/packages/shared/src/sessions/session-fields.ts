import { graphql } from 'react-relay';

void graphql`
  fragment sessionFields on Session {
    title
    status
    date
    ...sessionList_session
    ...sessionDetail_session
  }
`;
