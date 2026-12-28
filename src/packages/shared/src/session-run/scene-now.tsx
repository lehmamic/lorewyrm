import { useLingui } from '@lingui/react/macro';
import { Swords } from 'lucide-react';
import { graphql, useFragment, useLazyLoadQuery } from 'react-relay';

import { Button, Heading, HeadingSize, Spinner, Text, TextColor } from '@lorewyrm/design-system';

import { LinkKind } from '../links/link-kind';
import { LinkScope } from '../links/link-scope';
import { MarkdownText } from '../markdown/markdown-text';
import type { useNpcChoices_campaign$key } from '../npcs/__generated__/useNpcChoices_campaign.graphql';
import { useAssignedNpcs } from '../npcs/use-assigned-npcs';
import { type NpcChoice, useNpcChoices } from '../npcs/use-npc-choices';
import { QueryBoundary } from '../relay/query-boundary';
import type { sceneNow_encounter$data, sceneNow_encounter$key } from './__generated__/sceneNow_encounter.graphql';
import type { sceneNowQuery } from './__generated__/sceneNowQuery.graphql';
import { SceneNpcBlock } from './scene-npc-block';
import type { NpcMention } from './scene-npcs';
import { splitScene } from './scene-sections';
import { EncounterFacts, EncounterLine, PlainList, ReadAloud, SceneBlock } from './scene-tab.styled';
import type { useSessionNpcs } from './use-session-npcs';

type SceneNowProps = {
  sceneId: string | null;
  isDeleted: boolean;
  sceneEncounters: sceneNow_encounter$key;
  sessionEncounters: sceneNow_encounter$key;
  campaign: useNpcChoices_campaign$key;
  session: ReturnType<typeof useSessionNpcs>;
  onRunEncounter: (encounterId: string) => void;
};

const encounterFragment = graphql`
  fragment sceneNow_encounter on Encounter @relay(plural: true) {
    id
    title
    combatants {
      id
      name
      npcId
      quantity
    }
  }
`;

type SceneTextProps = {
  sceneId: string;
  combatants: readonly NpcMention[];
  choices: readonly NpcChoice[];
  session: ReturnType<typeof useSessionNpcs>;
};

function SceneText({ sceneId, combatants, choices, session }: SceneTextProps) {
  const { t } = useLingui();
  const { node } = useLazyLoadQuery<sceneNowQuery>(
    graphql`
      query sceneNowQuery($id: ID!) {
        node(id: $id) {
          ... on Article {
            summary
            content
            ...useAssignedNpcs_article @alias(as: "cast")
          }
        }
      }
    `,
    { id: sceneId },
    { fetchPolicy: 'store-and-network' },
  );
  const assigned = useAssignedNpcs(node?.cast);
  const content = node?.content ?? '';
  const { readAloud, sequence, npcs: npcText, clues } = splitScene(content);

  return (
    <LinkScope self={{ kind: LinkKind.Article, id: sceneId }}>
      {node?.summary && <Text color={TextColor.Muted}>{node.summary}</Text>}
      {!content && <Text color={TextColor.Muted}>{t`This scene has no text yet.`}</Text>}
      {readAloud && (
        <SceneBlock aria-labelledby="run-read-aloud-heading">
          <Heading level={3} size={HeadingSize.Small} id="run-read-aloud-heading">
            {t`Read aloud`}
          </Heading>
          <ReadAloud>
            <MarkdownText>{readAloud}</MarkdownText>
          </ReadAloud>
        </SceneBlock>
      )}
      {sequence && (
        <SceneBlock aria-labelledby="run-sequence-heading">
          <Heading level={3} size={HeadingSize.Small} id="run-sequence-heading">
            {t`Sequence`}
          </Heading>
          <MarkdownText>{sequence}</MarkdownText>
        </SceneBlock>
      )}
      <SceneNpcBlock
        sceneId={sceneId}
        text={npcText}
        content={content}
        combatants={combatants}
        assigned={assigned}
        choices={choices}
        session={session}
      />
      {clues && (
        <SceneBlock aria-labelledby="run-clues-heading">
          <Heading level={3} size={HeadingSize.Small} id="run-clues-heading">
            {t`Clues`}
          </Heading>
          <MarkdownText>{clues}</MarkdownText>
        </SceneBlock>
      )}
    </LinkScope>
  );
}

type EncounterListProps = {
  title: string;
  headingId: string;
  encounters: sceneNow_encounter$data;
  onRun: (encounterId: string) => void;
};

function EncounterList({ title, headingId, encounters, onRun }: EncounterListProps) {
  const { t } = useLingui();

  return (
    encounters.length > 0 && (
      <SceneBlock aria-labelledby={headingId}>
        <Heading level={3} size={HeadingSize.Small} id={headingId}>
          {title}
        </Heading>
        <PlainList>
          {encounters.map((encounter) => (
            <EncounterLine key={encounter.id}>
              <EncounterFacts>
                <strong>{encounter.title}</strong>
                {encounter.combatants
                  .map(({ name, quantity }) => (quantity > 1 ? `${quantity} × ${name}` : name))
                  .join(', ')}
              </EncounterFacts>
              <Button
                iconStart={<Swords aria-hidden />}
                aria-label={t`Run initiative: ${encounter.title}`}
                onClick={() => onRun(encounter.id)}
              >
                {t`Run initiative`}
              </Button>
            </EncounterLine>
          ))}
        </PlainList>
      </SceneBlock>
    )
  );
}

export function SceneNow({
  sceneId,
  isDeleted,
  sceneEncounters,
  sessionEncounters,
  campaign,
  session,
  onRunEncounter,
}: SceneNowProps) {
  const { t } = useLingui();
  const choices = useNpcChoices(campaign);
  const ofScene = useFragment(encounterFragment, sceneEncounters);
  const ofSession = useFragment(encounterFragment, sessionEncounters);
  const npcCombatants = ofScene.flatMap(({ combatants }) =>
    combatants.flatMap(({ npcId, name }) => (npcId ? [{ id: npcId, name }] : [])),
  );

  return (
    <>
      {isDeleted && <Text color={TextColor.Muted}>{t`This scene was deleted. The path still shows its name.`}</Text>}
      {sceneId && (
        <QueryBoundary
          key={sceneId}
          fallback={<Spinner label={t`Loading`} />}
          errorFallback={<Text color={TextColor.Muted}>{t`This could not be loaded`}</Text>}
        >
          <SceneText sceneId={sceneId} combatants={npcCombatants} choices={choices} session={session} />
        </QueryBoundary>
      )}
      <EncounterList
        title={t`Encounters`}
        headingId="run-encounters-heading"
        encounters={ofScene}
        onRun={onRunEncounter}
      />
      <EncounterList
        title={t`More encounters of this session`}
        headingId="run-session-encounters-heading"
        encounters={ofSession}
        onRun={onRunEncounter}
      />
    </>
  );
}
