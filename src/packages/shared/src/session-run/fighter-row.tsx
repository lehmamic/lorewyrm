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

import { useCoverUrl } from '../images/image-url-context';
import type { EntryRef } from '../links/entry-ref';
import { EntryRefLink } from '../links/entry-ref-link';
import { NpcVitals } from '../npcs/npc-vitals';
import { QueryBoundary } from '../relay/query-boundary';
import { CharacterVitals } from './character-vitals';
import { FighterHeader, FighterName, FighterRoot, FighterSpacer } from './fight.styled';
import { type Fighter, isDown, isHazard } from './fight-order';
import type { FightRules } from './fight-rules';
import { HeldVitals } from './held-vitals';
import { useNpcVitalsContext } from './npc-vitals-context';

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
  const { id, characterId, liveNpcId, isOut } = fighter;
  const avatarUrl = useCoverUrl(fighter.avatarImageId);
  const npcs = useNpcVitalsContext();
  const vitals = liveNpcId ? npcs?.valueOf(liveNpcId) : undefined;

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
        (isHazard(fighter) ? (
          fighter.maximumHitPoints !== null && (
            <HeldVitals
              name={label}
              held={fighter}
              rules={{ ...rules, conditions: null }}
              onChange={(change) =>
                onChange(id, (current) => {
                  const next = change(current);
                  return next.maximumHitPoints === null ? current : next;
                })
              }
            />
          )
        ) : characterId ? (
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
        ) : liveNpcId && vitals && npcs ? (
          <NpcVitals
            name={label}
            statblockMaximum={fighter.statblockMaximumHitPoints ?? null}
            vitals={vitals}
            rules={rules}
            onChange={(update) => npcs.change(liveNpcId, update)}
          />
        ) : (
          <HeldVitals
            name={label}
            held={fighter}
            rules={rules}
            onChange={(change) => onChange(id, (current) => change(current))}
          />
        ))}
    </FighterRoot>
  );
}
