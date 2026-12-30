import { useLingui } from '@lingui/react/macro';
import { useRef } from 'react';
import { graphql, useFragment } from 'react-relay';

import { Heading, HeadingSize } from '@lorewyrm/design-system';

import { CombatantCards } from '../encounters/combatant-item.styled';
import { EncounterHint, EncounterSection } from '../encounters/encounter-builder.styled';
import { useUndoToast } from '../feedback/use-undo-toast';
import type { encounterHazards_campaign$key } from './__generated__/encounterHazards_campaign.graphql';
import type { encounterHazards_encounter$key } from './__generated__/encounterHazards_encounter.graphql';
import { AddHazard } from './add-hazard';
import { HazardItem } from './hazard-item';
import { hazardIndex, type HazardRow, newHazardRow, partyLevels, type PartyMember, withHazardKeys } from './hazard-row';
import { HazardRules, type LoadedHazardRules } from './hazard-rules';
import { type ChangeHazards, useEncounterHazards } from './use-encounter-hazards';

type EncounterHazardsProps = {
  encounter: encounterHazards_encounter$key;
  campaign: encounterHazards_campaign$key;
};

export function EncounterHazards({ encounter: encounterRef, campaign }: EncounterHazardsProps) {
  const encounter = useFragment(
    graphql`
      fragment encounterHazards_encounter on Encounter {
        party {
          level
          takesPart
        }
        ...useEncounterHazards_encounter
      }
    `,
    encounterRef,
  );
  const { rows, change } = useEncounterHazards(encounter);
  const party = partyLevels(encounter.party.filter(({ takesPart }) => takesPart));

  return <EncounterHazardsFields campaign={campaign} rows={rows} change={change} party={party} />;
}

type EncounterHazardsFieldsProps = {
  campaign: encounterHazards_campaign$key;
  rows: readonly HazardRow[];
  change: ChangeHazards;
  party: readonly PartyMember[];
};

export function EncounterHazardsFields({ campaign: campaignRef, ...props }: EncounterHazardsFieldsProps) {
  const campaign = useFragment(
    graphql`
      fragment encounterHazards_campaign on Campaign {
        id
        ruleSystem {
          id
        }
        rulePlugin {
          ...hazardRules_plugin
        }
      }
    `,
    campaignRef,
  );

  return (
    <HazardRules plugin={campaign.rulePlugin}>
      {(rules) => <HazardSection {...props} campaignId={campaign.id} systemId={campaign.ruleSystem.id} rules={rules} />}
    </HazardRules>
  );
}

type HazardSectionProps = Omit<EncounterHazardsFieldsProps, 'campaign'> & {
  campaignId: string;
  systemId: string;
  rules: LoadedHazardRules | null;
};

function HazardSection({ campaignId, systemId, rules, rows, change, party }: HazardSectionProps) {
  const { t } = useLingui();
  const showUndo = useUndoToast();
  const addRef = useRef<HTMLButtonElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const canAdd = (rules?.entryTypes.length ?? 0) > 0;

  if (!canAdd && rows.length === 0) {
    return null;
  }

  const remove = (key: string, removed: HazardRow) => {
    const index = hazardIndex(rows, key, removed.id);
    change((current) => {
      const place = hazardIndex(current, key, removed.id);
      return current.filter((_, position) => position !== place);
    });
    (addRef.current ?? headingRef.current)?.focus();
    showUndo({
      title: t`Removed ${removed.name}`,
      onUndo: () =>
        change((current) =>
          removed.id !== null && current.some(({ id }) => id === removed.id)
            ? current
            : [...current.slice(0, index), removed, ...current.slice(index)],
        ),
    });
  };

  return (
    <EncounterSection aria-labelledby="hazards-heading">
      <Heading ref={headingRef} tabIndex={-1} level={3} size={HeadingSize.Small} id="hazards-heading">
        {t`Hazards and objects`}
      </Heading>
      {rows.length > 0 ? (
        <CombatantCards aria-labelledby="hazards-heading">
          {withHazardKeys(rows).map(({ key, row }) => (
            <HazardItem
              key={key}
              campaignId={campaignId}
              row={row}
              rules={rules}
              party={party}
              onChange={(patch) =>
                change((current) => {
                  const place = hazardIndex(current, key, row.id);
                  return current.map((other, position) => (position === place ? { ...other, ...patch } : other));
                })
              }
              onRemove={() => remove(key, row)}
            />
          ))}
        </CombatantCards>
      ) : (
        <EncounterHint>{t`No hazard yet. Add traps, hazards or siege weapons.`}</EncounterHint>
      )}
      {canAdd && (
        <AddHazard
          scope={{ campaignId, systemId, types: rules!.entryTypes }}
          toggleRef={addRef}
          onAdd={(entry) => change((current) => [...current, newHazardRow(entry)])}
        />
      )}
    </EncounterSection>
  );
}
