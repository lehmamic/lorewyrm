import { useLingui } from '@lingui/react/macro';
import { Fragment, useId } from 'react';

import { Heading, HeadingSize, Text, ToggleChipGroup, ToggleChipGroupItem } from '@lorewyrm/design-system';

import { useRollLabels } from '../../compendium/use-roll-labels';
import { PluginText } from '../../links/plugin-text';
import { useMeasures } from '../../measures/use-measures';
import { useActionFilter } from '../action-filter-context';
import {
  type ActionFilter,
  type ActionPlace,
  filterValue,
  matchesFilter,
  offeredFilters,
  placeOf,
  type ShownAction,
  shownActions,
} from '../actions';
import { levelBelow, useSheetFeatures } from '../features/sheet-features-context';
import { DamageRolls, HitRoll, useActionRolls } from './action-rolls';
import { ActionPropertyList, ActionTitle } from './action-texts';
import {
  ActionHead,
  ActionList,
  ActionName,
  ActionProperties,
  ActionRange,
  ActionRoll,
  ActionRollList,
  ActionRow,
  ActionSection,
  ActionsRoot,
  ActionText,
} from './actions-widget.styled';
import { AttackTable } from './attack-table';
import { GeneralActions } from './general-actions';
import { ResourceUses } from './resource-uses';
import { missingValue, type WidgetProps } from './widget-props';

function Rolls({ action }: { action: ShownAction }) {
  const { t } = useLingui();
  const { rollTypeLabel } = useRollLabels();
  const { lines, damage } = useActionRolls(action);

  if (lines.length === 0 && damage.length === 0) {
    return null;
  }
  return (
    <ActionRollList>
      {lines.map((line) => (
        <Fragment key={line.hit.roll.id}>
          <ActionRoll>
            <dt>{lines.length > 1 ? line.title : rollTypeLabel(line.hit.roll.type)}</dt>
            <dd>
              <HitRoll {...line.hit} />
            </dd>
          </ActionRoll>
          {line.damage.length > 0 && (
            <ActionRoll>
              <dt>{t`Damage`}</dt>
              <dd>
                <DamageRolls damage={line.damage} circumstance={line.hit.roll.circumstance} />
              </dd>
            </ActionRoll>
          )}
        </Fragment>
      ))}
      {damage.length > 0 && (
        <ActionRoll>
          <dt>{t`Damage`}</dt>
          <dd>
            <DamageRolls damage={damage} />
          </dd>
        </ActionRoll>
      )}
    </ActionRollList>
  );
}

function Feature({ action, pack, data }: { action: ShownAction } & Pick<WidgetProps, 'pack' | 'data'>) {
  const measures = useMeasures();
  const nameId = useId();

  return (
    <ActionRow aria-labelledby={nameId}>
      <ActionHead>
        <ActionName>
          <ActionTitle action={action} nameId={nameId} />
          {action.range && <ActionRange>{measures.text(action.range)}</ActionRange>}
        </ActionName>
        <Rolls action={action} />
      </ActionHead>
      {(action.properties || action.marks.length > 0) && (
        <ActionProperties>
          <ActionPropertyList action={action} />
        </ActionProperties>
      )}
      {action.description && (
        <ActionText>
          <PluginText self={action.entry ?? undefined}>{measures.text(action.description)}</PluginText>
        </ActionText>
      )}
      {action.resource && <ResourceUses pack={pack} values={data.stats.values} resource={action.resource} />}
    </ActionRow>
  );
}

type ShownSection = { key: string; title: string | null; actions: ShownAction[] };

type SectionProps = { section: ShownSection; titleId: string; label: string } & Pick<WidgetProps, 'pack' | 'data'>;

function Section({ section: { title, actions }, titleId, label, pack, data }: SectionProps) {
  const placed = (place: ActionPlace) => actions.filter((action) => placeOf(action) === place);
  const attacks = placed('attack');
  const features = placed('feature');
  const general = placed('general');
  const { level } = useSheetFeatures();

  return (
    <ActionSection>
      {title && (
        <Heading level={levelBelow(level)} size={HeadingSize.Small} id={titleId}>
          {title}
        </Heading>
      )}
      {attacks.length > 0 && (
        <AttackTable label={title ?? label} actions={attacks} pack={pack} values={data.stats.values} />
      )}
      {features.length > 0 && (
        <ActionList aria-label={title ? undefined : label} aria-labelledby={title ? titleId : undefined}>
          {features.map((action) => (
            <Feature key={action.id} action={action} pack={pack} data={data} />
          ))}
        </ActionList>
      )}
      {general.length > 0 && <GeneralActions actions={general} />}
    </ActionSection>
  );
}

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
  const sections: ShownSection[] = isGrouped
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
        <Section
          key={section.key}
          section={section}
          titleId={`${titleId}-${section.key}`}
          label={label}
          pack={pack}
          data={data}
        />
      ))}
    </ActionsRoot>
  );
}
