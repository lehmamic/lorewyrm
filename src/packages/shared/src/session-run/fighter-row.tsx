import { useLingui } from '@lingui/react/macro';
import { LogOut, Undo2, X } from 'lucide-react';

import {
  Avatar,
  AvatarSize,
  Badge,
  ControlSize,
  IconButton,
  Spinner,
  Text,
  TextColor,
  TextSize,
  Tone,
} from '@lorewyrm/design-system';

import { ConditionMarks } from '../character-sheet/condition-marks';
import type { ConditionRemoval } from '../character-sheet/condition-removal';
import { useUndoToast } from '../feedback/use-undo-toast';
import { useCoverUrl } from '../images/image-url-context';
import type { EntryRef } from '../links/entry-ref';
import { EntryRefLink } from '../links/entry-ref-link';
import { QueryBoundary } from '../relay/query-boundary';
import { useLoadRuleEntries } from '../rule-engine/rule-entries/use-load-rule-entries';
import { CharacterVitals } from './character-vitals';
import {
  FighterConditions,
  FighterDetails,
  FighterHeader,
  FighterName,
  FighterRoot,
  FighterSpacer,
} from './fight.styled';
import { type Fighter, isDown } from './fight-order';
import type { FightRules } from './fight-rules';
import { FighterVitals } from './fighter-vitals';

export type ChangeFighter = (id: string, change: (fighter: Fighter) => Fighter) => void;

export const fighterElementId = (id: string) => `fighter-${id}`;

type FighterRowProps = {
  fighter: Fighter;
  label: string;
  reference: EntryRef | null;
  round: number;
  rules: FightRules;
  onChange: ChangeFighter;
  onTakeOut: (fighter: Fighter, label: string) => void;
  onRemove: (fighters: readonly Fighter[], label: string) => void;
};

function currentConditions({ conditions }: Fighter, rules: FightRules): Fighter['conditions'] {
  const of = rules.conditions?.of;
  if (!of) {
    return conditions;
  }
  const saved = new Set(conditions.map(({ entryId }) => entryId));
  const shown = new Set<string>();
  return conditions.flatMap(({ entryId, level }) => {
    const { id } = of(entryId);
    if (shown.has(id) || (id !== entryId && saved.has(id))) {
      return [];
    }
    shown.add(id);
    return [{ entryId: id, level }];
  });
}

function withCondition(fighter: Fighter, entryId: string, level: number): Fighter {
  const isKnown = fighter.conditions.some((condition) => condition.entryId === entryId);

  return {
    ...fighter,
    conditions:
      level <= 0
        ? fighter.conditions.filter((condition) => condition.entryId !== entryId)
        : isKnown
          ? fighter.conditions.map((condition) => (condition.entryId === entryId ? { entryId, level } : condition))
          : [...fighter.conditions, { entryId, level }],
  };
}

export function FighterRow({
  fighter,
  label,
  reference,
  round,
  rules,
  onChange,
  onTakeOut,
  onRemove,
}: FighterRowProps) {
  const { t } = useLingui();
  const { id, characterId, maximumHitPoints, damage, isOut } = fighter;
  const avatarUrl = useCoverUrl(fighter.avatarImageId);
  const limitOf = (max: number | null) => max ?? Number.MAX_SAFE_INTEGER;
  useLoadRuleEntries(fighter.conditions.map(({ entryId }) => entryId));
  const showUndo = useUndoToast();
  const setCondition = (entryId: string, level: number) =>
    onChange(id, (current) =>
      withCondition({ ...current, conditions: currentConditions(current, rules) }, entryId, level),
    );
  const removeWithUndo = ({ title, entryIds }: ConditionRemoval) => {
    const removed = currentConditions(fighter, rules).filter(({ entryId }) => entryIds.includes(entryId));
    entryIds.forEach((entryId) => setCondition(entryId, 0));
    showUndo({ title, onUndo: () => removed.forEach(({ entryId, level }) => setCondition(entryId, level)) });
  };

  return (
    <FighterRoot id={fighterElementId(id)} tabIndex={-1} aria-label={label}>
      <FighterHeader>
        {characterId && <Avatar name={fighter.name} alt="" size={AvatarSize.Small} src={avatarUrl ?? undefined} />}
        <FighterName $isMuted={isOut}>
          {reference ? (
            <EntryRefLink reference={reference} isQuiet>
              {label}
            </EntryRefLink>
          ) : (
            label
          )}
        </FighterName>
        {isDown(fighter) && <Badge tone={Tone.Danger}>{t`Down`}</Badge>}
        {isOut && <Badge>{t`Out of the fight`}</Badge>}
        <FighterSpacer />
        {isOut ? (
          <IconButton
            size={ControlSize.Small}
            label={t`Bring ${label} back`}
            icon={<Undo2 aria-hidden />}
            onClick={() => onChange(id, (current) => ({ ...current, isOut: false }))}
          />
        ) : (
          <IconButton
            size={ControlSize.Small}
            label={t`Take ${label} out of the fight`}
            icon={<LogOut aria-hidden />}
            onClick={() => onTakeOut(fighter, label)}
          />
        )}
        <IconButton
          size={ControlSize.Small}
          label={t`Remove ${label} from the fight`}
          icon={<X aria-hidden />}
          onClick={() => onRemove([fighter], label)}
        />
      </FighterHeader>
      {!isOut &&
        (characterId ? (
          <QueryBoundary
            fallback={<Spinner label={t`Loading`} />}
            errorFallback={
              <Text size={TextSize.Small} color={TextColor.Muted}>
                {t`This could not be loaded`}
              </Text>
            }
          >
            <CharacterVitals characterId={characterId} name={label} round={round} rules={rules} />
          </QueryBoundary>
        ) : (
          <FighterDetails>
            <FighterVitals
              name={label}
              max={maximumHitPoints}
              damage={damage}
              onDamage={(points) =>
                onChange(id, (current) => ({
                  ...current,
                  damage: Math.min(limitOf(current.maximumHitPoints), current.damage + points),
                }))
              }
              onHeal={(points) =>
                onChange(id, (current) => ({ ...current, damage: Math.max(0, current.damage - points) }))
              }
              onMaximumChange={(max) =>
                onChange(id, (current) => ({
                  ...current,
                  maximumHitPoints: max,
                  damage: Math.min(limitOf(max), current.damage),
                }))
              }
            />
            {rules.conditions && (
              <FighterConditions>
                <ConditionMarks
                  label={t`Conditions of ${label}`}
                  active={currentConditions(fighter, rules)}
                  catalog={rules.conditions}
                  onChange={setCondition}
                  onRemove={removeWithUndo}
                />
              </FighterConditions>
            )}
          </FighterDetails>
        ))}
    </FighterRoot>
  );
}
