import { useLingui } from '@lingui/react/macro';
import { UserRound } from 'lucide-react';
import { type ReactNode, useMemo } from 'react';
import { graphql, useFragment } from 'react-relay';

import {
  AvatarSize,
  EmptyState,
  Heading,
  HeadingSize,
  Spinner,
  Text,
  TextColor,
  TextSize,
  ToggleChipGroup,
  ToggleChipGroupItem,
} from '@lorewyrm/design-system';

import { CharacterAvatar } from '../characters/character-avatar';
import { CharacterStatus } from '../characters/character-status';
import { useCharacterLabels } from '../characters/use-character-labels';
import { CharacterCoreValueList } from '../core-values/character-core-value-list';
import { LinkKind } from '../links/link-kind';
import { QueryBoundary } from '../relay/query-boundary';
import { useRevisitedQuery } from '../relay/use-revisited-query';
import { characterPath } from '../routing/app-path';
import type { charactersTab_campaign$key } from './__generated__/charactersTab_campaign.graphql';
import type { charactersTab_session$key } from './__generated__/charactersTab_session.graphql';
import type { charactersTabQuery } from './__generated__/charactersTabQuery.graphql';
import { CampaignRules } from './campaign-rules';
import { RunCard } from './run-card';
import { Presence, RunCards, RunSection } from './run-card.styled';
import { useSessionPresence } from './use-session-presence';

type CharactersTabProps = { campaign: charactersTab_campaign$key; session: charactersTab_session$key };

function PartyOverview({ campaign: campaignRef, session: sessionRef }: CharactersTabProps) {
  const { t } = useLingui();
  const { characterName } = useCharacterLabels();
  const campaign = useFragment(
    graphql`
      fragment charactersTab_campaign on Campaign {
        id
        ...campaignRules_campaign
      }
    `,
    campaignRef,
  );
  const session = useFragment(
    graphql`
      fragment charactersTab_session on Session {
        ...useSessionPresence_session
      }
    `,
    sessionRef,
  );
  const campaignId = campaign.id;
  const loaded = useRevisitedQuery<charactersTabQuery>(
    graphql`
      query charactersTabQuery($campaignId: ID!) {
        campaign(id: $campaignId) {
          characters {
            id
            name
            status
            npcArticleId
            isCompanion
            owner {
              userId
              displayName
            }
            ...characterAvatar_character
            ...characterCoreValueList_character
          }
        }
      }
    `,
    { campaignId },
  );
  const saved = loaded.campaign?.characters;
  const characters = useMemo(
    () =>
      saved?.filter(
        ({ status, owner, npcArticleId, isCompanion }) =>
          (status as CharacterStatus) === CharacterStatus.Active && (owner || isCompanion) && !npcArticleId,
      ) ?? [],
    [saved],
  );
  const characterIds = useMemo(() => characters.map(({ id }) => id), [characters]);
  const { isPresent, setPresent } = useSessionPresence(session, characterIds);

  if (characters.length === 0) {
    return (
      <EmptyState
        icon={<UserRound />}
        title={t`No characters yet`}
        description={t`Active characters that belong to a player or accompany the group are shown here.`}
      />
    );
  }

  const present = characters.filter(({ id }) => isPresent(id));
  const cards = (valuesOf?: (character: (typeof characters)[number]) => ReactNode) => (
    <RunCards>
      {present.map((character) => (
        <RunCard
          key={character.id}
          reference={{ kind: LinkKind.Character, id: character.id }}
          path={characterPath(campaignId, character.id)}
          name={characterName(character.name)}
          detail={
            character.owner
              ? character.owner.displayName && t`Played by ${character.owner.displayName}`
              : t`Accompanies the group`
          }
          avatar={<CharacterAvatar character={character} size={AvatarSize.Medium} />}
        >
          {valuesOf?.(character)}
        </RunCard>
      ))}
    </RunCards>
  );

  return (
    <>
      <Presence>
        <Text id="run-presence-label" size={TextSize.Small} color={TextColor.Muted}>
          {t`Here in this session`}
        </Text>
        <ToggleChipGroup
          aria-labelledby="run-presence-label"
          value={present.map(({ id }) => id)}
          onValueChange={(next) => {
            for (const { id } of characters) {
              if (isPresent(id) !== next.includes(id)) {
                setPresent(id, next.includes(id));
              }
            }
          }}
        >
          {characters.map(({ id, name }) => (
            <ToggleChipGroupItem key={id} value={id}>
              {characterName(name)}
            </ToggleChipGroupItem>
          ))}
        </ToggleChipGroup>
      </Presence>
      {present.length > 0 ? (
        <CampaignRules campaign={campaign} placeholder={cards()}>
          {(rules) =>
            cards(rules ? (character) => <CharacterCoreValueList character={character} pack={rules.pack} /> : undefined)
          }
        </CampaignRules>
      ) : (
        <Text color={TextColor.Muted}>{t`Nobody is here in this session.`}</Text>
      )}
    </>
  );
}

export function CharactersTab(props: CharactersTabProps) {
  const { t } = useLingui();

  return (
    <RunSection aria-labelledby="run-party-heading">
      <Heading level={2} size={HeadingSize.Medium} id="run-party-heading">
        {t`Characters in this session`}
      </Heading>
      <QueryBoundary
        fallback={<Spinner label={t`Loading`} />}
        errorFallback={<Text color={TextColor.Muted}>{t`This could not be loaded`}</Text>}
      >
        <PartyOverview {...props} />
      </QueryBoundary>
    </RunSection>
  );
}
