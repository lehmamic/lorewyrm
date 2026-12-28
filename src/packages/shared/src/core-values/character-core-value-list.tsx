import { useLingui } from '@lingui/react/macro';
import { useMemo } from 'react';
import { graphql, useFragment } from 'react-relay';

import { Text, TextColor, TextSize } from '@lorewyrm/design-system';
import type { DerivedStats, PluginPack } from '@lorewyrm/plugin-api';

import { characterDraftOf } from '../characters/character-draft-of';
import { parsePlay } from '../characters/use-character-play';
import { useLocalize } from '../rule-engine/use-localize';
import type { characterCoreValueList_character$key } from './__generated__/characterCoreValueList_character.graphql';
import { CoreValueList } from './core-value-list';
import { characterCoreValues } from './core-values';

type CharacterCoreValueListProps = { character: characterCoreValueList_character$key; pack: PluginPack };

export function CharacterCoreValueList({ character: characterRef, pack }: CharacterCoreValueListProps) {
  const { t } = useLingui();
  const localize = useLocalize();
  const { state, play, additions, calculation } = useFragment(
    graphql`
      fragment characterCoreValueList_character on Character {
        state
        play
        additions {
          entryId
          role
        }
        calculation {
          stats
        }
      }
    `,
    characterRef,
  );
  const stats = calculation?.stats;
  const core = useMemo(
    () =>
      state && stats
        ? characterCoreValues(
            pack,
            {
              character: characterDraftOf(state, parsePlay(play), additions),
              stats: JSON.parse(stats) as DerivedStats,
            },
            localize,
          )
        : null,
    [additions, localize, pack, play, state, stats],
  );

  return core ? (
    <CoreValueList {...core} />
  ) : (
    <Text size={TextSize.Small} color={TextColor.Muted}>
      {t`This character is not finished yet`}
    </Text>
  );
}
