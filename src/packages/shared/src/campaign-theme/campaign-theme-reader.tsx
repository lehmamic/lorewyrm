import { useEffect } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';

import type { campaignThemeReaderQuery } from './__generated__/campaignThemeReaderQuery.graphql';

export type CampaignTheme = { campaignId: string; theme: string | null };

type CampaignThemeReaderProps = {
  campaignId: string;
  onRead: (theme: CampaignTheme) => void;
};

export function CampaignThemeReader({ campaignId, onRead }: CampaignThemeReaderProps) {
  const data = useLazyLoadQuery<campaignThemeReaderQuery>(
    graphql`
      query campaignThemeReaderQuery($id: ID!) {
        campaign(id: $id) {
          id
          rulePlugin {
            id
            theme
          }
        }
      }
    `,
    { id: campaignId },
  );
  const theme = data.campaign?.rulePlugin?.theme ?? null;

  useEffect(() => onRead({ campaignId, theme }), [campaignId, onRead, theme]);

  return null;
}
