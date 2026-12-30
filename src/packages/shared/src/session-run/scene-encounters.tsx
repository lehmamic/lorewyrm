import { useLingui } from '@lingui/react/macro';
import { Swords } from 'lucide-react';
import { graphql, useFragment } from 'react-relay';

import { Button, Heading, HeadingSize } from '@lorewyrm/design-system';

import type {
  sceneEncounters_encounter$data,
  sceneEncounters_encounter$key,
} from './__generated__/sceneEncounters_encounter.graphql';
import { EncounterFacts, EncounterLine, PlainList, SceneBlock } from './scene-tab.styled';

const encounterFragment = graphql`
  fragment sceneEncounters_encounter on Encounter @relay(plural: true) {
    id
    title
    combatants {
      id
      name
      quantity
    }
  }
`;

type EncounterListProps = {
  title: string;
  headingId: string;
  encounters: sceneEncounters_encounter$data;
  onRun: (encounterId: string) => void;
};

function EncounterList({ title, headingId, encounters, onRun }: EncounterListProps) {
  const { t } = useLingui();

  return (
    encounters.length > 0 && (
      <SceneBlock aria-labelledby={headingId}>
        <Heading level={2} size={HeadingSize.Small} id={headingId}>
          {title}
        </Heading>
        <PlainList>
          {encounters.map((encounter) => (
            <EncounterLine key={encounter.id}>
              <EncounterFacts>
                <strong>{encounter.title}</strong>
                {encounter.combatants
                  .map(({ name, quantity }) => (quantity > 1 ? `${quantity} × ${name}` : name))
                  .join(', ')}
              </EncounterFacts>
              <Button
                iconStart={<Swords aria-hidden />}
                aria-label={t`Run initiative: ${encounter.title}`}
                onClick={() => onRun(encounter.id)}
              >
                {t`Run initiative`}
              </Button>
            </EncounterLine>
          ))}
        </PlainList>
      </SceneBlock>
    )
  );
}

type SceneEncountersProps = {
  sceneEncounters: sceneEncounters_encounter$key;
  sessionEncounters: sceneEncounters_encounter$key;
  onRunEncounter: (encounterId: string) => void;
};

export function SceneEncounters({ sceneEncounters, sessionEncounters, onRunEncounter }: SceneEncountersProps) {
  const { t } = useLingui();
  const ofScene = useFragment(encounterFragment, sceneEncounters);
  const ofSession = useFragment(encounterFragment, sessionEncounters);

  return (
    <>
      <EncounterList
        title={t`Encounters`}
        headingId="run-encounters-heading"
        encounters={ofScene}
        onRun={onRunEncounter}
      />
      <EncounterList
        title={t`More encounters of this session`}
        headingId="run-session-encounters-heading"
        encounters={ofSession}
        onRun={onRunEncounter}
      />
    </>
  );
}
