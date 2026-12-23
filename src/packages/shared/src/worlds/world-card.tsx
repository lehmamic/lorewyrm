import { useLingui } from '@lingui/react/macro';
import { graphql, useFragment } from 'react-relay';
import { Link } from 'react-router';

import { Badge, Card, CardVariant, Cover } from '@lorewyrm/design-system';

import { toCoverColor } from '../appearance/appearance-color';
import { CardBody, CardMeta, CardTitleText } from '../campaigns/campaign-card.styled';
import { useCoverUrl } from '../images/image-url-context';
import { worldPath } from '../routing/app-path';
import type { worldCard_world$key } from './__generated__/worldCard_world.graphql';
import { useWorldRoleLabel, WorldRole } from './use-world-role-label';
import { WorldDraftKind } from './world-draft';

export function WorldCard({ world }: { world: worldCard_world$key }) {
  const { t } = useLingui();
  const roleLabel = useWorldRoleLabel();
  const data = useFragment(
    graphql`
      fragment worldCard_world on World {
        id
        name
        kind
        viewerRole
        ruleSystem {
          name
        }
        appearance {
          color
          coverImageId
        }
      }
    `,
    world,
  );
  const coverUrl = useCoverUrl(data.appearance.coverImageId);
  const isSetting = data.kind === WorldDraftKind.OfficialSetting;

  return (
    <Card variant={CardVariant.Interactive} asChild>
      <Link to={worldPath(data.id)}>
        <Cover color={toCoverColor(data.appearance.color)} imageUrl={coverUrl} />
        <CardBody>
          <CardTitleText>{data.name}</CardTitleText>
          <CardMeta>
            <Badge>{isSetting ? t`Official setting` : t`Own world`}</Badge>
            {data.ruleSystem && <span>{data.ruleSystem.name}</span>}
            {data.viewerRole && data.viewerRole !== WorldRole.Owner && <Badge>{roleLabel(data.viewerRole)}</Badge>}
          </CardMeta>
        </CardBody>
      </Link>
    </Card>
  );
}
