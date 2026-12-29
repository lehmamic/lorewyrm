import { useLingui } from '@lingui/react/macro';
import type { ReactNode } from 'react';
import { graphql } from 'react-relay';
import { Link } from 'react-router';

import { Heading, HeadingSize, Text, TextColor, TextSize } from '@lorewyrm/design-system';

import { CharacterStatus } from '../characters/character-status';
import { useCharacterLabels } from '../characters/use-character-labels';
import type { EntryLabel } from '../compendium/use-entry-names';
import { useLoadedEntryNames } from '../compendium/use-loaded-entry-names';
import { useErrorToast } from '../feedback/use-error-toast';
import { useUndoToast } from '../feedback/use-undo-toast';
import type { SavedLoot } from '../loot/loot-item';
import { NpcBoundary } from '../npcs/npc-boundary';
import { useRevisitedQuery } from '../relay/use-revisited-query';
import { campaignEncountersPath } from '../routing/app-path';
import type { lootSectionQuery } from './__generated__/lootSectionQuery.graphql';
import type { useFightLootMarks_fight$key } from './__generated__/useFightLootMarks_fight.graphql';
import {
  defeatedFirst,
  linesWith,
  lootKeyOf,
  type LootLine as Line,
  lootLines,
  type LootSource,
  type LootUnit,
  markOf,
} from './fight-loot';
import { LootLines, LootSectionHeader, LootSectionRoot } from './fight-loot.styled';
import { FighterSide } from './fight-order';
import type { FightRules } from './fight-rules';
import type { LineUpCharacter } from './line-up';
import { LootLine } from './loot-line';
import { useFightLootMarks } from './use-fight-loot-marks';
import { useGiveLoot } from './use-give-loot';
import type { FightState } from './use-session-fights';

type NpcLoot = ReadonlyMap<string, readonly SavedLoot[]>;

const noNpcLoot: NpcLoot = new Map();

function WithNpcLoot({ ids, children }: { ids: readonly string[]; children: (loot: NpcLoot) => ReactNode }) {
  const { nodes } = useRevisitedQuery<lootSectionQuery>(
    graphql`
      query lootSectionQuery($ids: [ID!]!) {
        nodes(ids: $ids) {
          ... on Article {
            id
            npc {
              loot {
                entryId
                text
                count
              }
            }
          }
        }
      }
    `,
    { ids },
  );

  return children(new Map(nodes.flatMap((node) => (node?.id ? [[node.id, node.npc?.loot ?? []] as const] : []))));
}

type LootSectionProps = {
  id?: string;
  sessionId: string;
  campaignId: string;
  encounter: { readonly id: string; readonly combatants: readonly LootSource[] };
  fight: useFightLootMarks_fight$key;
  state: FightState;
  isEnded: boolean;
  rules: FightRules;
  party: readonly LineUpCharacter[];
  characters: readonly { readonly id: string; readonly name: string | null | undefined }[];
};

export function LootSection({
  id,
  sessionId,
  campaignId,
  encounter,
  fight,
  state,
  isEnded,
  rules,
  party,
  characters,
}: LootSectionProps) {
  const { t } = useLingui();
  const { characterName } = useCharacterLabels();
  const showError = useErrorToast();
  const showUndo = useUndoToast();
  const loot = useFightLootMarks({ sessionId, encounterId: encounter.id, fight, write: state.write });
  const give = useGiveLoot(loot);
  const { fighters } = state.fight;
  const names = new Map(characters.map((character) => [character.id, characterName(character.name)]));
  const nameOf = (characterId: string) => names.get(characterId) ?? t`a former character`;
  const isFighting = (characterId: string) => fighters.some((fighter) => fighter.characterId === characterId);
  const recipients = rules.hasInventory
    ? party
        .filter(({ characterId, status }) => isFighting(characterId) || status === CharacterStatus.Active)
        .toSorted((left, right) => Number(isFighting(right.characterId)) - Number(isFighting(left.characterId)))
        .map(({ characterId, name }) => ({ id: characterId, name: characterName(name) }))
    : null;
  const npcIds = [
    ...new Set(
      [...fighters, ...loot.known].flatMap(({ npcId, side }) => (npcId && side === FighterSide.Enemy ? [npcId] : [])),
    ),
  ].sort();

  const takeBack = (units: readonly LootUnit[], what: string) => {
    loot.mark(units.map((unit) => markOf(unit, { isHandedOut: false, characterId: null })));
    const owners = [...new Set(units.flatMap(({ characterId }) => characterId ?? []))].map(nameOf).join(', ');
    if (!owners) {
      return;
    }
    showUndo({
      title: t`${what} is open again`,
      description: t`It stays in the inventory of ${owners}.`,
      onUndo: () =>
        void loot
          .changeCurrent((current) => {
            const saved = new Map(current.map((mark) => [lootKeyOf(mark), mark]));
            return units
              .filter((unit) => !saved.get(lootKeyOf(unit))?.isHandedOut)
              .map((unit) =>
                markOf(unit, {
                  // The server takes no one who has left the campaign
                  characterId: unit.characterId && names.has(unit.characterId) ? unit.characterId : null,
                }),
              );
          })
          .catch(showError),
    });
  };

  const contentOf = (npcLoot: NpcLoot, hasFailed = false) => (
    <LootContent
      campaignId={campaignId}
      encounterId={encounter.id}
      lines={lootLines({
        combatants: encounter.combatants,
        npcLoot,
        fighters,
        removed: loot.known,
        marks: loot.marks,
      })}
      isEnded={isEnded}
      hasFailed={hasFailed}
      hasInventory={rules.hasInventory}
      renderLine={(line, label) => (
        <LootLine
          key={line.key}
          line={line}
          label={label}
          recipients={recipients}
          nameOf={nameOf}
          onMark={loot.markOpen}
          onTakeBack={takeBack}
          onGive={give}
        />
      )}
    />
  );

  return (
    <LootSectionRoot id={id} aria-label={t`Loot`}>
      {npcIds.length === 0 ? (
        contentOf(noNpcLoot)
      ) : (
        <NpcBoundary errorFallback={contentOf(noNpcLoot, true)}>
          <WithNpcLoot ids={npcIds}>{contentOf}</WithNpcLoot>
        </NpcBoundary>
      )}
    </LootSectionRoot>
  );
}

type LootContentProps = {
  campaignId: string;
  encounterId: string;
  lines: readonly Line[];
  isEnded: boolean;
  hasFailed: boolean;
  hasInventory: boolean;
  renderLine: (line: Line, label: EntryLabel | undefined) => ReactNode;
};

function LootContent({
  campaignId,
  encounterId,
  lines,
  isEnded,
  hasFailed,
  hasInventory,
  renderLine,
}: LootContentProps) {
  const { t } = useLingui();
  const { names } = useLoadedEntryNames(
    lines.flatMap(({ entryId }) => entryId ?? []),
    campaignId,
  );
  const units = lines.flatMap((line) => line.units);
  const total = units.length;
  const done = units.filter(({ isHandedOut }) => isHandedOut).length;
  const listOf = (some: readonly Line[], label: string) => (
    <LootLines aria-label={label}>
      {some.map((line) => renderLine(line, line.entryId ? names.get(line.entryId) : undefined))}
    </LootLines>
  );
  const groups = [
    { title: t`From defeated opponents`, lines: linesWith(lines, ({ isDefeated }) => isDefeated) },
    { title: t`Still carried`, lines: linesWith(lines, ({ isDefeated }) => !isDefeated) },
  ].filter((group) => group.lines.length > 0);

  return (
    <>
      <LootSectionHeader>
        <Heading level={2} size={HeadingSize.Medium}>
          {t`Loot`}
        </Heading>
        <Text role="status" size={TextSize.Small} color={TextColor.Secondary}>
          {total > 0 && t`${done} of ${total} handed out`}
        </Text>
      </LootSectionHeader>
      {hasFailed && <Text color={TextColor.Muted}>{t`This could not be loaded`}</Text>}
      {total === 0 && !hasFailed && (
        <Text color={TextColor.Secondary}>
          {t`None of these opponents carries loot.`}{' '}
          <Link to={campaignEncountersPath(campaignId, encounterId)}>{t`Add it to the encounter.`}</Link>
        </Text>
      )}
      {total > 0 && !hasInventory && (
        <Text size={TextSize.Small} color={TextColor.Muted}>
          {t`This rule system has no inventory, so loot can only be checked off here.`}
        </Text>
      )}
      {isEnded
        ? total > 0 && listOf(defeatedFirst(lines), t`Loot of this fight`)
        : groups.map((group) => (
            <div key={group.title}>
              <Heading level={3} size={HeadingSize.Small}>
                {group.title}
              </Heading>
              {listOf(group.lines, group.title)}
            </div>
          ))}
    </>
  );
}
