import { graphql } from 'react-relay';

export const worldFieldsFragment = graphql`
  fragment worldFields_world on World {
    id
    name
    kind
    settingName
    description
    settingNotes
    viewerRole
    viewerCanEdit
    viewerCanDelete
    ruleSystem {
      id
      name
    }
    appearance {
      color
      coverImageId
    }
  }
`;
