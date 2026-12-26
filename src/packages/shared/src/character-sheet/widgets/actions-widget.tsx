import { useLingui } from '@lingui/react/macro';
import { Fragment, useId } from 'react';

import { Text, ToggleChipGroup, ToggleChipGroupItem } from '@lorewyrm/design-system';

import { useRollLabels } from '../../compendium/use-roll-labels';
import { useMeasures } from '../../measures/use-measures';
import { useRuleEntries } from '../../rule-engine/rule-entries/rule-entries-context';
import { EntryDetailsButton } from '../../workflows/entry-details-button';
import { useActionFilter } from '../action-filter-context';
import {
  type ActionFilter,
  damageText,
  filterValue,
  matchesFilter,
  offeredFilters,
  type ShownAction,
  shownActions,
} from '../actions';
import { isImpossible } from '../roll-circumstance';
import { RollMark } from '../roll-mark';
import { FieldLabel, RollOutcome, RollText } from '../sheet-field.styled';
import {
  ActionHead,
  ActionList,
  ActionName,
  ActionProperties,
  ActionRoll,
  ActionRolls,
  ActionRow,
  ActionSection,
  ActionsRoot,
  ActionText,
} from './actions-widget.styled';
import { ResourceUses } from './resource-uses';
import { missingValue, type WidgetProps } from './widget-props';

function Damage({ text }: { text: string | null }) {
  const { t } = useLingui();

  return (
    text && (
      <ActionRoll>
        <dt>{t`Damage`}</dt>
        <dd>
          <RollText>{text}</RollText>
        </dd>
      </ActionRoll>
    )
  );
}

function Rolls({ action }: { action: ShownAction }) {
  const { rollTypeLabel } = useRollLabels();

  if (action.checks.length === 0 && action.damage.length === 0) {
    return null;
  }
  return (
    <ActionRolls>
      {action.checks.map(({ roll, damage }) => (
        <Fragment key={roll.id}>
          <ActionRoll>
            <dt>{rollTypeLabel(roll.type)}</dt>
            <dd>
              <RollOutcome>
                <RollText>{isImpossible(roll.circumstance) ? missingValue : roll.text}</RollText>
                <RollMark circumstance={roll.circumstance} />
              </RollOutcome>
            </dd>
          </ActionRoll>
          <Damage text={damageText(damage, roll.circumstance)} />
        </Fragment>
      ))}
      <Damage text={damageText(action.damage)} />
    </ActionRolls>
  );
}

function Action({ action, pack, data }: { action: ShownAction } & Pick<WidgetProps, 'pack' | 'data'>) {
  const measures = useMeasures();
  const ruleEntries = useRuleEntries();
  const nameId = useId();
  const name = measures.text(action.name);
  const entry = action.entry ? ruleEntries?.find(action.entry) : null;

  return (
    <ActionRow aria-labelledby={nameId}>
      <ActionHead>
        <ActionName>
          <span id={nameId}>{name}</span>
          {entry && entry.isOpen !== false && <EntryDetailsButton entryId={action.entry!} name={name} />}
        </ActionName>
        <Rolls action={action} />
      </ActionHead>
      {action.properties && <ActionProperties>{measures.text(action.properties)}</ActionProperties>}
      {action.description && <ActionText>{measures.text(action.description)}</ActionText>}
      {action.resource && <ResourceUses pack={pack} values={data.stats.values} resource={action.resource} />}
    </ActionRow>
  );
}

type Section = { key: string; title: string | null; actions: ShownAction[] };

export function ActionsWidget(props: WidgetProps) {
  const { t } = useLingui();
  const { field, pack, data, localize } = props;
  const { value, onChange } = useActionFilter();
  const titleId = useId();
  const groups = pack.sheet?.actionGroups ?? [];
  const actions = shownActions(props, localize, groups);
  const label = field.label ? localize(field.label) : t`Actions`;

  if (actions.length === 0) {
    return <Text>{missingValue}</Text>;
  }
  const filters = offeredFilters(actions, groups);
  const active = filters.find((filter) => filterValue(filter) === value) ?? { kind: 'all' as const };
  const nameOf = (filter: ActionFilter): string => {
    switch (filter.kind) {
      case 'all':
        return t`All`;
      case 'attack':
        return t`Attack`;
      case 'group':
        return localize(groups.find(({ id }) => id === filter.id)!.label);
      case 'other':
        return t({ message: 'Other', context: 'actions' });
      case 'limited':
        return t`Limited use`;
    }
  };

  const isGrouped = active.kind === 'all' && actions.some(({ group }) => group !== null);
  const sections: Section[] = isGrouped
    ? [
        ...groups.map((group) => ({
          key: `group-${group.id}`,
          title: localize(group.label),
          actions: actions.filter((action) => action.group === group.id),
        })),
        {
          key: 'other',
          title: t({ message: 'Other', context: 'actions' }),
          actions: actions.filter((action) => action.group === null),
        },
      ].filter((section) => section.actions.length > 0)
    : [{ key: 'all', title: null, actions: actions.filter((action) => matchesFilter(action, active)) }];

  return (
    <ActionsRoot>
      {filters.length > 1 && (
        <ToggleChipGroup
          type="single"
          aria-label={t`Filter actions`}
          value={filterValue(active)}
          onValueChange={(next) => onChange(next === 'all' ? null : next)}
        >
          {filters.map((filter) => (
            <ToggleChipGroupItem key={filterValue(filter)} value={filterValue(filter)}>
              {nameOf(filter)}
            </ToggleChipGroupItem>
          ))}
        </ToggleChipGroup>
      )}
      {sections.map((section) => (
        <ActionSection key={section.key}>
          {section.title && <FieldLabel id={`${titleId}-${section.key}`}>{section.title}</FieldLabel>}
          <ActionList
            aria-label={section.title ? undefined : label}
            aria-labelledby={section.title ? `${titleId}-${section.key}` : undefined}
          >
            {section.actions.map((action) => (
              <Action key={action.id} action={action} pack={pack} data={data} />
            ))}
          </ActionList>
        </ActionSection>
      ))}
    </ActionsRoot>
  );
}
