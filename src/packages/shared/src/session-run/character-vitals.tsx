import { useLingui } from '@lingui/react/macro';
import { useMemo } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';

import { Text, TextColor, TextSize } from '@lorewyrm/design-system';
import type { DerivedStats } from '@lorewyrm/plugin-api';

import { ConditionMarks } from '../character-sheet/condition-marks';
import { removeConditions } from '../character-sheet/condition-removal';
import { damaged, healed, type HitPoints, hitPointsOf, hitPointsPatch } from '../character-sheet/hit-points';
import { useCharacterPlay } from '../characters/use-character-play';
import type { characterVitalsQuery } from './__generated__/characterVitalsQuery.graphql';
import { useCharacterQueue } from './character-queue';
import { FighterConditions, FighterDetails } from './fight.styled';
import type { FightRules } from './fight-rules';
import { FighterVitals } from './fighter-vitals';

type CharacterVitalsProps = {
  characterId: string;
  name: string;
  round: number;
  rules: FightRules;
};

export function CharacterVitals({ characterId, name, round, rules }: CharacterVitalsProps) {
  const { t } = useLingui();
  const { character } = useLazyLoadQuery<characterVitalsQuery>(
    graphql`
      query characterVitalsQuery($characterId: ID!) {
        character(id: $characterId) {
          id
          play
          calculation {
            stats
          }
        }
      }
    `,
    { characterId },
    { fetchPolicy: 'store-and-network', fetchKey: round },
  );
  const { values, play, changeCurrent } = useCharacterPlay(characterId, character?.play, false, useCharacterQueue());
  const saved = character?.calculation?.stats;
  const stats = useMemo(() => (saved ? (JSON.parse(saved) as DerivedStats) : null), [saved]);
  const key = rules.initiative?.hitPoints;
  const max = key ? stats?.resources?.[key]?.max : undefined;

  if (!character) {
    return <Text size={TextSize.Small} color={TextColor.Muted}>{t`This character no longer exists`}</Text>;
  }

  const hitPoints = key && max !== undefined ? hitPointsOf(key, max, values) : null;
  const change = (update: (current: HitPoints) => HitPoints) =>
    key && max !== undefined && changeCurrent((current) => hitPointsPatch(update(hitPointsOf(key, max, current))));
  const { conditions } = rules;

  return (
    <FighterDetails>
      {hitPoints ? (
        <FighterVitals
          name={name}
          max={hitPoints.max}
          damage={hitPoints.used}
          temporary={hitPoints.temporary}
          onDamage={(points) => change((current) => damaged(current, points))}
          onHeal={(points) => change((current) => healed(current, points))}
        />
      ) : (
        <Text size={TextSize.Small} color={TextColor.Muted}>{t`Hit points are on the character sheet`}</Text>
      )}
      {conditions && (
        <FighterConditions>
          <ConditionMarks
            label={t`Conditions of ${name}`}
            active={Object.entries(values.conditions ?? {}).map(([entryId, level]) => ({ entryId, level }))}
            catalog={conditions}
            onChange={(id, level) => play.change({ conditions: { [id]: level > 0 ? level : null } })}
            onRemove={(removal) => removeConditions(play, removal)}
          />
        </FighterConditions>
      )}
    </FighterDetails>
  );
}
