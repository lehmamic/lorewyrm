import { useLingui } from '@lingui/react/macro';
import { ListPlus, Plus, TimerOff } from 'lucide-react';
import { useId, useState } from 'react';

import {
  Badge,
  Button,
  ControlSize,
  Heading,
  HeadingSize,
  NumberInput,
  Text,
  TextColor,
  TextSize,
} from '@lorewyrm/design-system';

import { CompendiumEntryHover } from '../compendium/compendium-entry-hover';
import { CombatantKind, CombatantName } from '../encounters/combatant-item.styled';
import { EncounterSection } from '../encounters/encounter-builder.styled';
import { HazardCard, HazardControls, HazardInitiative, HazardNoteText, HazardTitle } from '../hazards/hazard.styled';
import { HazardDetails, HazardKind } from '../hazards/hazard-details';
import { maximumInitiative, suggestedInitiative } from '../hazards/hazard-item';
import type { PartyMember } from '../hazards/hazard-row';
import type { LoadedHazardRules } from '../hazards/hazard-rules';
import { useLocale } from '../i18n/locale-provider';
import { GroupFighters, GroupList } from './fight.styled';
import { type Fighter, isDown } from './fight-order';
import type { FightRules } from './fight-rules';
import { type ChangeFighter, FighterRow } from './fighter-row';
import type { FightHazard } from './hazard-list';

export const hazardElementId = (id: string) => `hazard-${id}`;

export type HazardControlsOfFight = {
  round: number;
  rules: FightRules;
  isAdding: boolean;
  onAdd: (hazardId: string) => void;
  // Null takes it out of the initiative
  onInitiative: (fighters: readonly Fighter[], initiative: number | null) => void;
  onChangeFighter: ChangeFighter;
  onTakeOut: (fighter: Fighter, label: string) => void;
  onRemove: (fighters: readonly Fighter[], label: string) => void;
};

type FightHazardsProps = {
  campaignId: string;
  hazards: readonly FightHazard[];
  hazardRules: LoadedHazardRules | null;
  party: readonly PartyMember[];
  // Left out before the fight starts
  isStarted?: boolean;
  onLevelChange?: (hazardId: string, level: number | null) => void;
  controls?: HazardControlsOfFight;
};

const labelOf = ({ name, number }: Fighter, count: number) => (number > 1 || count > 1 ? `${name} ${number}` : name);

function PutIn({ hazard, onPut }: { hazard: FightHazard; onPut: (initiative: number) => void }) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const [value, setValue] = useState<number | null>(hazard.initiative ?? suggestedInitiative);
  const { name } = hazard;

  return (
    <HazardControls>
      <HazardInitiative>
        <NumberInput
          aria-label={t`Initiative of ${name}`}
          size={ControlSize.Small}
          locale={locale}
          decrementLabel={t`Less`}
          incrementLabel={t`More`}
          min={-maximumInitiative}
          max={maximumInitiative}
          value={value}
          onValueChange={setValue}
        />
      </HazardInitiative>
      <Button
        size={ControlSize.Small}
        iconStart={<ListPlus aria-hidden />}
        aria-label={t`Put into the initiative: ${name}`}
        disabled={value === null}
        onClick={() => value !== null && onPut(Math.round(value))}
      >
        {t`Put into the initiative`}
      </Button>
    </HazardControls>
  );
}

function RunningCopies({ hazard, controls }: { hazard: FightHazard; controls: HazardControlsOfFight }) {
  const { t } = useLingui();
  const { id, name, standing, waiting, quantity } = hazard;
  const ordered = standing.filter((fighter) => !waiting.includes(fighter));
  const initiative = ordered[0]?.initiative;
  const focusCard = () => document.getElementById(hazardElementId(id))?.focus();

  return (
    <>
      {standing.length < quantity && (
        <HazardControls>
          <Button
            size={ControlSize.Small}
            iconStart={<Plus aria-hidden />}
            aria-label={t`Add to the fight: ${name}`}
            disabled={controls.isAdding}
            onClick={() => {
              focusCard();
              controls.onAdd(id);
            }}
          >
            {t`Add to the fight`}
          </Button>
        </HazardControls>
      )}
      {ordered.length > 0 && (
        <HazardControls>
          <Text size={TextSize.Small} color={TextColor.Secondary}>
            {t`In the order of initiative with ${initiative}`}
          </Text>
          <Button
            size={ControlSize.Small}
            iconStart={<TimerOff aria-hidden />}
            aria-label={t`Take out of the initiative: ${name}`}
            onClick={() => {
              focusCard();
              controls.onInitiative(ordered, null);
            }}
          >
            {t`Take out of the initiative`}
          </Button>
        </HazardControls>
      )}
      {waiting.length > 0 && (
        <>
          {ordered.length === 0 && (
            <PutIn
              hazard={hazard}
              onPut={(next) => {
                focusCard();
                controls.onInitiative(waiting, next);
              }}
            />
          )}
          <GroupFighters aria-label={t`Copies of ${name}`}>
            {waiting.map((fighter) => (
              <FighterRow
                key={fighter.id}
                fighter={fighter}
                label={labelOf(fighter, standing.length)}
                reference={null}
                round={controls.round}
                rules={controls.rules}
                onChange={controls.onChangeFighter}
                onTakeOut={controls.onTakeOut}
                onRemove={controls.onRemove}
              />
            ))}
          </GroupFighters>
        </>
      )}
    </>
  );
}

// An ended fight, or a fight that is not running, only says how each copy ended up.
function EndedCopies({ standing }: { standing: readonly Fighter[] }) {
  const { t } = useLingui();

  return (
    <GroupFighters>
      {standing.map((fighter) => {
        const { id, maximumHitPoints: max, damage, isOut } = fighter;
        const label = labelOf(fighter, standing.length);
        const current = max === null ? null : max - damage;

        return (
          <li key={id}>
            <HazardControls>
              <Text size={TextSize.Small}>{label}</Text>
              {current !== null && (
                <Text size={TextSize.Small} color={TextColor.Secondary}>
                  {t`${current} of ${max} hit points`}
                </Text>
              )}
              {isDown(fighter) && <Badge>{t`Down`}</Badge>}
              {isOut && <Badge>{t`Out of the fight`}</Badge>}
            </HazardControls>
          </li>
        );
      })}
    </GroupFighters>
  );
}

export function FightHazards({
  campaignId,
  hazards,
  hazardRules,
  party,
  isStarted = true,
  onLevelChange,
  controls,
}: FightHazardsProps) {
  const { t } = useLingui();
  const headingId = useId();

  if (hazards.length === 0) {
    return null;
  }

  return (
    <EncounterSection aria-labelledby={headingId}>
      <Heading level={2} size={HeadingSize.Medium} id={headingId}>
        {t`Hazards and objects`}
      </Heading>
      <GroupList aria-labelledby={headingId}>
        {hazards.map((hazard) => {
          const { id, name, entryId, note, level, initiative, quantity, standing } = hazard;
          const count = isStarted ? standing.length : quantity;

          return (
            <HazardCard key={id} asChild>
              <li id={hazardElementId(id)} tabIndex={-1} aria-label={name}>
                <HazardTitle>
                  <CombatantName>
                    <CompendiumEntryHover entryId={entryId}>{name}</CompendiumEntryHover>
                  </CombatantName>
                  <CombatantKind>
                    <HazardKind entryId={entryId} campaignId={campaignId} />
                  </CombatantKind>
                  <Badge>{t`${count} ×`}</Badge>
                </HazardTitle>
                {note && <HazardNoteText>{note}</HazardNoteText>}
                {!isStarted && (
                  <Text size={TextSize.Small} color={TextColor.Secondary}>
                    {initiative === null ? t`Not in the initiative` : t`Initiative ${initiative}`}
                  </Text>
                )}
                {controls ? (
                  <RunningCopies hazard={hazard} controls={controls} />
                ) : (
                  isStarted && <EndedCopies standing={standing} />
                )}
                <HazardDetails
                  name={name}
                  entryId={entryId}
                  campaignId={campaignId}
                  rules={hazardRules}
                  party={party}
                  level={level}
                  onLevelChange={onLevelChange && hazard.isInEncounter ? (next) => onLevelChange(id, next) : undefined}
                  defaultOpen
                />
              </li>
            </HazardCard>
          );
        })}
      </GroupList>
    </EncounterSection>
  );
}
