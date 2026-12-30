import { useLingui } from '@lingui/react/macro';
import { useMemo } from 'react';
import { graphql } from 'react-relay';
import { Link } from 'react-router';

import { Alert, AvatarSize, Text, TextColor, TextSize, Tone } from '@lorewyrm/design-system';
import type { CharacterDraft, CharacterPlay, DerivedStats } from '@lorewyrm/plugin-api';

import { previewedHeaderSections } from '../character-sheet/preview-sections';
import { SheetSection } from '../character-sheet/sheet-section';
import { CharacterAvatar } from '../characters/character-avatar';
import { type AddedEntry, characterDraftOf } from '../characters/character-draft-of';
import { CharacterStatus } from '../characters/character-status';
import { useCharacterLabels } from '../characters/use-character-labels';
import { LinkKind } from '../links/link-kind';
import { useOpenInPanel } from '../links/use-open-in-panel';
import { PluginDisplay } from '../plugin-display/plugin-display';
import { useRevisitedQuery } from '../relay/use-revisited-query';
import { characterPath, characterWorkflowPath } from '../routing/app-path';
import { type LoadedRules, RulesBoundary } from '../rule-engine/rules-boundary';
import type { npcCharacterSummaryQuery } from './__generated__/npcCharacterSummaryQuery.graphql';
import { CharacterIdentity, NpcKeyValues } from './npc.styled';

type KeyValuesProps = LoadedRules & {
  level: 4 | 5;
  state: string;
  play: string | null | undefined;
  additions: readonly AddedEntry[];
  stats: string;
};

function KeyValues({ level, pack, pluginId, state, play, additions, stats }: KeyValuesProps) {
  const character = useMemo(
    () => characterDraftOf(state, play ? (JSON.parse(play) as CharacterPlay) : undefined, additions),
    [additions, play, state],
  );
  const data = useMemo(() => ({ stats: JSON.parse(stats) as DerivedStats, rolls: [], hasFailed: false }), [stats]);

  const sections = previewedHeaderSections(pack);

  return (
    sections.length > 0 && (
      <PluginDisplay theme={pack.theme}>
        <NpcKeyValues>
          {sections.map((section) => (
            <SheetSection
              key={section.id}
              section={section}
              level={level}
              isDense
              pack={pack}
              pluginId={pluginId}
              character={character}
              data={data}
            />
          ))}
        </NpcKeyValues>
      </PluginDisplay>
    )
  );
}

export type NpcCharacterSummaryProps = { campaignId: string; characterId: string; sectionLevel: 4 | 5 };

export function NpcCharacterSummary({ campaignId, characterId, sectionLevel }: NpcCharacterSummaryProps) {
  const { t } = useLingui();
  const { characterName } = useCharacterLabels();
  const openInPanel = useOpenInPanel();
  const { character } = useRevisitedQuery<npcCharacterSummaryQuery>(
    graphql`
      query npcCharacterSummaryQuery($characterId: ID!) {
        character(id: $characterId) {
          id
          name
          status
          state
          play
          additions {
            entryId
            role
          }
          rulePlugin {
            ...rulesBoundary_plugin
          }
          rulePluginNeedsClientUpdate
          calculation {
            stats
          }
          ...characterAvatar_character
        }
      }
    `,
    { characterId },
  );

  if (!character) {
    return (
      <Alert
        tone={Tone.Info}
        title={t`This character sheet no longer exists`}
        description={t`Remove it when you edit the article. Then you can create a new one.`}
      />
    );
  }

  const { id, state, play, additions, calculation } = character;
  const isDraft = (character.status as CharacterStatus) === CharacterStatus.Draft;
  const level = state ? (JSON.parse(state) as CharacterDraft).level : undefined;

  return (
    <>
      <CharacterIdentity>
        <CharacterAvatar character={character} size={AvatarSize.Medium} />
        <Text>
          <Link
            to={isDraft ? characterWorkflowPath(campaignId, id) : characterPath(campaignId, id)}
            onClick={openInPanel({ kind: LinkKind.Character, id })}
          >
            {characterName(character.name)}
          </Link>
          {level !== undefined && ` · ${t`Level ${level}`}`}
        </Text>
      </CharacterIdentity>
      {isDraft && (
        <Text size={TextSize.Small} color={TextColor.Muted}>
          {t`This character is not finished yet`}
        </Text>
      )}
      {state && calculation && (
        <RulesBoundary plugin={character.rulePlugin} needsClientUpdate={character.rulePluginNeedsClientUpdate}>
          {(rules) => (
            <KeyValues
              {...rules}
              level={sectionLevel}
              state={state}
              play={play}
              additions={additions}
              stats={calculation.stats}
            />
          )}
        </RulesBoundary>
      )}
    </>
  );
}
