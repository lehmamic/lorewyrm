import { useLingui } from '@lingui/react/macro';
import { useCallback, useMemo } from 'react';
import { fetchQuery, graphql, useFragment, useRelayEnvironment } from 'react-relay';

import { Button, ControlSize, Heading, HeadingSize } from '@lorewyrm/design-system';

import { CharacterStatus } from '../characters/character-status';
import { useLocale } from '../i18n/locale-provider';
import { useQueuedValue } from '../relay/use-queued-value';
import type { encounterParty_encounter$key } from './__generated__/encounterParty_encounter.graphql';
import type { encounterPartyQuery } from './__generated__/encounterPartyQuery.graphql';
import { CharacterChips, type PartyCharacter } from './character-chips';
import { EncounterHint, EncounterSection, EncounterSectionHeader } from './encounter-builder.styled';
import { useChangeEncounterParticipantsMutation } from './use-change-encounter-participants-mutation';

export type Participants = readonly string[] | null;

const query = graphql`
  query encounterPartyQuery($id: ID!) {
    encounter(id: $id) {
      usesActiveParty
      party {
        characterId
        takesPart
      }
    }
  }
`;

type SavedParty = {
  readonly usesActiveParty: boolean;
  readonly party: readonly { readonly characterId: string; readonly takesPart: boolean }[];
};

function participantsOf(encounter: SavedParty | null | undefined): Participants {
  return encounter && !encounter.usesActiveParty
    ? encounter.party.filter(({ takesPart }) => takesPart).map(({ characterId }) => characterId)
    : null;
}

export function EncounterParty({ encounter: encounterRef }: { encounter: encounterParty_encounter$key }) {
  const { locale } = useLocale();
  const environment = useRelayEnvironment();
  const { execute } = useChangeEncounterParticipantsMutation();
  const encounter = useFragment(
    graphql`
      fragment encounterParty_encounter on Encounter {
        id
        usesActiveParty
        party {
          characterId
          name
          level
          status
          takesPart
        }
      }
    `,
    encounterRef,
  );
  const { id, party } = encounter;
  const saved = useMemo(() => participantsOf(encounter), [encounter]);
  const save = useCallback(
    (participantIds: Participants) => execute({ input: { id, participantIds }, locale }),
    [execute, id, locale],
  );
  const load = useCallback(
    async () =>
      participantsOf((await fetchQuery<encounterPartyQuery>(environment, query, { id }).toPromise())?.encounter),
    [environment, id],
  );
  const { value: chosen, change } = useQueuedValue(saved, save, load);

  return <EncounterPartyFields party={party} chosen={chosen} change={change} />;
}

type EncounterPartyFieldsProps = {
  party: readonly PartyCharacter[];
  chosen: Participants;
  change: (update: (current: Participants) => Participants) => void;
};

export function EncounterPartyFields({ party, chosen, change }: EncounterPartyFieldsProps) {
  const { t } = useLingui();
  const active = party.filter(({ status }) => status === CharacterStatus.Active).map(({ characterId }) => characterId);

  return (
    <EncounterSection aria-labelledby="party-heading">
      <EncounterSectionHeader>
        <Heading level={3} size={HeadingSize.Small} id="party-heading">
          {t`Characters taking part`}
        </Heading>
        {chosen !== null && (
          <Button size={ControlSize.Small} onClick={() => change(() => null)}>
            {t`Whole party`}
          </Button>
        )}
      </EncounterSectionHeader>
      {party.length > 0 && (
        <CharacterChips characters={party} chosenIds={chosen ?? active} onChange={(next) => change(() => next)} />
      )}
      <EncounterHint>
        {party.length === 0
          ? t`No finished character belongs to this campaign yet.`
          : chosen === null
            ? t`Every active character takes part, also the ones that join later.`
            : t`Only the chosen characters take part.`}
      </EncounterHint>
    </EncounterSection>
  );
}
