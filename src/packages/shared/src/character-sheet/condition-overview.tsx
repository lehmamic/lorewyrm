import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';

import {
  Button,
  ControlSize,
  LevelStepper,
  Spinner,
  Text,
  TextColor,
  TextSize,
  ToggleTile,
} from '@lorewyrm/design-system';

import { EntryName } from '../links/entry-name';
import { PluginIcon } from '../rule-engine/plugin-icon';
import { OfferStatus } from '../rule-engine/rule-entries/use-offered-entries';
import { OverviewGrid, OverviewRoot } from './condition-overview.styled';
import type { Condition, ConditionCatalog, HeldCondition } from './use-condition-catalog';

type ConditionOverviewProps = {
  catalog: ConditionCatalog;
  held: readonly HeldCondition[];
  onChange: (entryId: string, level: number) => void;
  explains: boolean;
};

export function ConditionOverview({ catalog, held, onChange, explains }: ConditionOverviewProps) {
  const { t, i18n } = useLingui();
  const [heldAtOpening] = useState(() => held.map(({ condition }) => condition.id));
  const heldById = new Map(held.map((one) => [one.condition.id, one]));
  const listed = new Map(
    [...catalog.offered, ...held.map(({ condition }) => condition), ...heldAtOpening.map(catalog.of)].map(
      (condition) => [condition.id, condition],
    ),
  );
  const tiles = [...listed.values()].sort((left, right) => left.name.localeCompare(right.name, i18n.locale));

  const change = ({ id }: Condition, level: number) => {
    const current = heldById.get(id);
    if (level > 0) {
      onChange(current?.savedId ?? id, level);
    } else if (current) {
      [current.savedId, ...current.otherIds].forEach((entryId) => onChange(entryId, 0));
    }
  };

  return (
    <OverviewRoot>
      {catalog.status === OfferStatus.Loading && <Spinner label={t`Loading`} />}
      {catalog.status === OfferStatus.Failed && (
        <>
          <Text size={TextSize.Small} color={TextColor.Muted}>{t`The conditions could not be loaded`}</Text>
          <Button size={ControlSize.Small} onClick={catalog.retry}>
            {t`Try again`}
          </Button>
        </>
      )}
      {catalog.status === OfferStatus.Ready && tiles.length === 0 && (
        <Text size={TextSize.Small} color={TextColor.Muted}>{t`No condition found`}</Text>
      )}
      {tiles.length > 0 && (
        <OverviewGrid>
          {tiles.map((condition) => {
            const { id, name, icon, highest } = condition;
            const level = heldById.get(id)?.level ?? 0;
            return (
              <li key={id}>
                <ToggleTile
                  icon={<PluginIcon icon={icon} />}
                  isPressed={level > 0}
                  onPressedChange={(isPressed) => change(condition, isPressed ? 1 : 0)}
                  footer={
                    highest > 1 && (
                      <LevelStepper
                        level={level}
                        max={highest}
                        valueLabel={level > 0 ? t`${name}: level ${level} of ${highest}` : t`${name}: off`}
                        lowerLabel={t`Lower ${name}`}
                        raiseLabel={t`Raise ${name}`}
                        onLevelChange={(next) => change(condition, next)}
                      />
                    )
                  }
                >
                  {explains ? (
                    <EntryName entryId={id} as="label">
                      {name}
                    </EntryName>
                  ) : (
                    name
                  )}
                </ToggleTile>
              </li>
            );
          })}
        </OverviewGrid>
      )}
    </OverviewRoot>
  );
}
