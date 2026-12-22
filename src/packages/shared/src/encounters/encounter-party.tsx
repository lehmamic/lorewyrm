import { useLingui } from '@lingui/react/macro';
import { useCallback, useMemo } from 'react';
import { fetchQuery, graphql, useFragment, useRelayEnvironment } from 'react-relay';

import {
  Button,
  ControlSize,
  Heading,
  HeadingSize,
  ToggleChipGroup,
  ToggleChipGroupItem,
} from '@lorewyrm/design-system';

import { useCharacterLabels } from '../characters/use-character-labels';
import { useLocale } from '../i18n/locale-provider';
import { useQueuedValue } from '../relay/use-queued-value';
import type { encounterParty_encounter$key } from './__generated__/encounterParty_encounter.graphql';
import type { encounterPartyQuery } from './__generated__/encounterPartyQuery.graphql';
import { EncounterHint, EncounterSection, EncounterSectionHeader } from './encounter-builder.styled';
import { useChangeEncounterParticipantsMutation } from './use-change-encounter-participants-mutation';

const activeStatus = 'ACTIVE';

type Participants = readonly string[] | null;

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
  const { t } = useLingui();
  const { locale } = useLocale();
  const { characterName, statusLabel } = useCharacterLabels();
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
  const active = party.filter(({ status }) => status === activeStatus).map(({ characterId }) => characterId);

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
        <ToggleChipGroup
          aria-label={t`Characters taking part`}
          value={[...(chosen ?? active)]}
          onValueChange={(next) => change(() => next)}
        >
          {party.map(({ characterId, name, level, status }) => (
            <ToggleChipGroupItem key={characterId} value={characterId}>
              {[characterName(name), t`Level ${level}`, status === activeStatus ? null : statusLabel(status)]
                .filter(Boolean)
                .join(' · ')}
            </ToggleChipGroupItem>
          ))}
        </ToggleChipGroup>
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
