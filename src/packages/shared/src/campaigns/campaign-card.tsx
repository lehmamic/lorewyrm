import { graphql, useFragment } from 'react-relay';
import { Link } from 'react-router';

import { Badge, Card, CardVariant, Cover, Tone } from '@lorewyrm/design-system';

import { toCoverColor } from '../appearance/appearance-color';
import { useCoverUrl } from '../images/image-url-context';
import { campaignPath } from '../routing/app-path';
import type { campaignCard_campaign$key } from './__generated__/campaignCard_campaign.graphql';
import { CardBody, CardMeta, CardTitleText } from './campaign-card.styled';
import { CampaignRole, useCampaignLabels } from './use-campaign-labels';

export function CampaignCard({ campaign }: { campaign: campaignCard_campaign$key }) {
  const data = useFragment(
    graphql`
      fragment campaignCard_campaign on Campaign {
        id
        name
        kind
        viewerRole
        ruleSystem {
          name
        }
        world {
          name
        }
        appearance {
          color
          coverImageId
        }
      }
    `,
    campaign,
  );
  const { kindLabel, roleLabel } = useCampaignLabels();
  const coverUrl = useCoverUrl(data.appearance.coverImageId);
  const role = roleLabel(data.viewerRole);

  return (
    <Card variant={CardVariant.Interactive} asChild>
      <Link to={campaignPath(data.id)}>
        <Cover color={toCoverColor(data.appearance.color)} imageUrl={coverUrl} />
        <CardBody>
          <CardTitleText>{data.name}</CardTitleText>
          <CardMeta>
            <span>{data.world.name}</span>
            <span aria-hidden>·</span>
            <span>{data.ruleSystem.name}</span>
          </CardMeta>
          <CardMeta>
            <Badge>{kindLabel(data.kind)}</Badge>
            {role && (
              <Badge tone={data.viewerRole === CampaignRole.GameMaster ? Tone.Brand : Tone.Accent}>{role}</Badge>
            )}
          </CardMeta>
        </CardBody>
      </Link>
    </Card>
  );
}
