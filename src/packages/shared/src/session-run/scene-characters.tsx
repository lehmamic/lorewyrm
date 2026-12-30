import { useLingui } from '@lingui/react/macro';
import { useMemo } from 'react';
import { graphql, useFragment } from 'react-relay';

import { Heading, HeadingSize } from '@lorewyrm/design-system';

import { useCharacterLabels } from '../characters/use-character-labels';
import { EntryRefLink } from '../links/entry-ref-link';
import { LinkKind } from '../links/link-kind';
import { LinkedRow, LinkedSection } from '../lists/linked-list';
import { LinkedDetail, LinkedItems } from '../lists/linked-list.styled';
import type { sceneCharacters_campaign$key } from './__generated__/sceneCharacters_campaign.graphql';
import type { useSessionPresence_session$key } from './__generated__/useSessionPresence_session.graphql';
import { isInParty } from './party';
import { useSessionPresence } from './use-session-presence';

type SceneCharactersProps = {
  campaign: sceneCharacters_campaign$key;
  session: useSessionPresence_session$key;
};

export function SceneCharacters({ campaign: campaignRef, session }: SceneCharactersProps) {
  const { t } = useLingui();
  const { characterName } = useCharacterLabels();
  const { characters } = useFragment(
    graphql`
      fragment sceneCharacters_campaign on Campaign {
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
        }
      }
    `,
    campaignRef,
  );
  const party = useMemo(() => characters.filter(isInParty), [characters]);
  const partyIds = useMemo(() => party.map(({ id }) => id), [party]);
  const { isPresent } = useSessionPresence(session, partyIds);
  const present = party.filter(({ id }) => isPresent(id));

  return (
    present.length > 0 && (
      <LinkedSection labelledBy="run-characters-heading">
        <Heading level={2} size={HeadingSize.Small} id="run-characters-heading">
          {t`Characters`}
        </Heading>
        <LinkedItems aria-labelledby="run-characters-heading">
          {present.map(({ id, name, owner }) => (
            <LinkedRow
              key={id}
              title={<EntryRefLink reference={{ kind: LinkKind.Character, id }}>{characterName(name)}</EntryRefLink>}
            >
              {owner ? (
                owner.displayName && <LinkedDetail>{t`Played by ${owner.displayName}`}</LinkedDetail>
              ) : (
                <LinkedDetail>{t`Accompanies the group`}</LinkedDetail>
              )}
            </LinkedRow>
          ))}
        </LinkedItems>
      </LinkedSection>
    )
  );
}
