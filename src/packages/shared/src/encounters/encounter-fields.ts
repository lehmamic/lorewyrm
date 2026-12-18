import { graphql } from 'react-relay';

void graphql`
  fragment encounterFields on Encounter {
    campaignId
    title
    ...encounterList_encounter
    ...encounterBuilder_encounter
  }
`;
