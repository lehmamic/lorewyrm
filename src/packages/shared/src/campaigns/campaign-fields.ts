import { graphql } from 'react-relay';

export const campaignFieldsFragment = graphql`
  fragment campaignFields_campaign on Campaign {
    id
    name
    kind
    pitch
    startLevel
    viewerRole
    viewerCanEdit
    viewerCanDelete
    world {
      worldId
      name
      kind
      appearance {
        color
        coverImageId
      }
    }
    ruleSystem {
      id
      name
    }
    rulePlugin {
      id
      theme
    }
    party {
      name
      plannedPlayers
    }
    rhythm {
      kind
      slots {
        day
        time
        weeks
      }
    }
    isRhythmChosen
    appearance {
      color
      coverImageId
    }
  }
`;
