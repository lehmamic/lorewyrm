import { useLingui } from '@lingui/react/macro';
import { MapPinned, Users } from 'lucide-react';
import { graphql, useFragment } from 'react-relay';

import { Button, EmptyState, Heading, HeadingSize, Spinner, Text, TextColor } from '@lorewyrm/design-system';

import { useLinkIndex } from '../links/link-index-context';
import { type NpcChoice, useNpcChoices } from '../npcs/use-npc-choices';
import { QueryBoundary } from '../relay/query-boundary';
import type { npcsTab_campaign$data, npcsTab_campaign$key } from './__generated__/npcsTab_campaign.graphql';
import type { npcsTab_session$key } from './__generated__/npcsTab_session.graphql';
import { CampaignRules } from './campaign-rules';
import { NamedNpcCards, NpcCards } from './npc-cards';
import { RunSection } from './run-card.styled';
import { npcMentionsOf, sceneNpcs } from './scene-npcs';
import type { ScenePathStep } from './session-path';
import { useSceneArticle } from './use-scene-article';
import { useSessionNpcs } from './use-session-npcs';

type SceneCastProps = {
  sceneId: string;
  campaign: npcsTab_campaign$data;
  added: ReturnType<typeof useSessionNpcs>['npcs'];
  choices: readonly NpcChoice[];
  onShowScene: () => void;
};

function SceneCast({ sceneId, campaign, added, choices, onShowScene }: SceneCastProps) {
  const { t } = useLingui();
  const index = useLinkIndex();
  const { content, assigned } = useSceneArticle(sceneId);
  const combatants = npcMentionsOf(
    campaign.encounters.filter(({ scenes }) => scenes.some(({ articleId }) => articleId === sceneId)),
  );
  const roles = new Map(choices.map(({ id, role }) => [id, role]));
  const companions = new Set(campaign.characters.map(({ companionArticleId }) => companionArticleId));
  const npcs = sceneNpcs({ sceneId, assigned, added, content, combatants, index })
    .filter(({ id }) => !companions.has(id))
    .map(({ id, name }) => ({ id, name, role: roles.get(id) ?? null }));

  if (npcs.length === 0) {
    return (
      <EmptyState
        icon={<Users />}
        title={t`No NPC in this scene yet.`}
        description={t`Add who is there on the tab of the scene.`}
        action={<Button onClick={onShowScene}>{t`Go to the scene`}</Button>}
      />
    );
  }

  return (
    <CampaignRules campaign={campaign} placeholder={<NamedNpcCards campaignId={campaign.id} npcs={npcs} />}>
      {(rules) => <NpcCards campaignId={campaign.id} npcs={npcs} rules={rules} />}
    </CampaignRules>
  );
}

type NpcsTabProps = {
  campaign: npcsTab_campaign$key;
  session: npcsTab_session$key;
  scene: ScenePathStep['scene'] | null;
  onShowScene: () => void;
};

export function NpcsTab({ campaign: campaignRef, session: sessionRef, scene, onShowScene }: NpcsTabProps) {
  const { t } = useLingui();
  const campaign = useFragment(
    graphql`
      fragment npcsTab_campaign on Campaign {
        id
        ...useNpcChoices_campaign
        ...campaignRules_campaign
        characters {
          companionArticleId
        }
        encounters {
          scenes {
            articleId
          }
          combatants {
            npcId
            name
          }
        }
      }
    `,
    campaignRef,
  );
  const session = useFragment(
    graphql`
      fragment npcsTab_session on Session {
        ...useSessionNpcs_session
      }
    `,
    sessionRef,
  );
  const { npcs: added } = useSessionNpcs(session);
  const choices = useNpcChoices(campaign);

  if (!scene) {
    return (
      <EmptyState
        icon={<MapPinned />}
        title={t`No scene yet`}
        description={t`The NPCs of the running scene are shown here.`}
        action={<Button onClick={onShowScene}>{t`Go to the scene`}</Button>}
      />
    );
  }

  const { id, name, isAvailable } = scene;

  return (
    <RunSection aria-labelledby="run-cast-heading">
      <Heading level={2} size={HeadingSize.Medium} id="run-cast-heading">
        {t`NPCs in ${name}`}
      </Heading>
      {isAvailable ? (
        <QueryBoundary
          key={id}
          fallback={<Spinner label={t`Loading`} />}
          errorFallback={<Text color={TextColor.Muted}>{t`This could not be loaded`}</Text>}
        >
          <SceneCast sceneId={id} campaign={campaign} added={added} choices={choices} onShowScene={onShowScene} />
        </QueryBoundary>
      ) : (
        <Text color={TextColor.Muted}>{t`This scene was deleted. The path still shows its name.`}</Text>
      )}
    </RunSection>
  );
}
