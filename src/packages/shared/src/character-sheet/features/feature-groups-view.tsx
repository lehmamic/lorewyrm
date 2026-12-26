import { useLingui } from '@lingui/react/macro';

import { FilteredGroups } from '@lorewyrm/design-system';
import { type Entry, type TracedEntry, traceEntries } from '@lorewyrm/plugin-api';

import type { ChosenList } from '../../features/chosen-lists';
import { EntryOriginText } from '../../features/entry-origin-text';
import { type EntryGroup, originOf, resourceKeysOf } from '../../features/feature-groups';
import { FeatureRow } from '../../features/feature-row';
import { FeatureList, UsesSlot } from '../../features/feature-row.styled';
import { EntryName } from '../../links/entry-name';
import { useMeasures } from '../../measures/use-measures';
import { valueLabel } from '../../rule-engine/value-label';
import { resourceOf, type ShownEntry } from '../sheet-content';
import { ResourceUses } from '../widgets/resource-uses';
import type { WidgetProps } from '../widgets/widget-props';
import { ChoiceRows } from './choice-rows';
import { useEntryMarks } from './entry-marks';
import { ListPicks, useIsLocked } from './list-picks';
import { useSheetFeatures } from './sheet-features-context';

type FeatureProps = WidgetProps & { shown: ShownEntry; traced: TracedEntry | undefined };

function Feature({ shown: { id, entry }, traced, ...props }: FeatureProps) {
  const { pack, character, data, localize, find } = props;
  const { t } = useLingui();
  const measures = useMeasures();
  const { lists } = useSheetFeatures();
  const marksOf = useEntryMarks(props);
  const isLocked = useIsLocked()(id);
  const name = entry ? localize(entry.name) : id;
  const origin = traced && originOf(traced);

  const resources = resourceKeysOf(id, data.stats.actions, find).flatMap(
    (key) => resourceOf(key, { character, data, find }) ?? [],
  );

  const originText = () => {
    if (origin?.kind !== 'entry') {
      return null;
    }
    const from: Entry | null = find(origin.entryId);
    const { step } = origin;
    const level = step?.at;
    const detail =
      step &&
      (step.track === 'level' ? t`Level ${level}` : `${valueLabel(pack, step.track, localize)} ${String(level)}`);
    return <EntryOriginText from={from ? localize(from.name) : origin.entryId} detail={detail} />;
  };

  return (
    <FeatureRow
      entryId={id}
      name={entry ? <EntryName entryId={id}>{name}</EntryName> : name}
      marks={marksOf(id)}
      origin={originText()}
      text={!isLocked && entry?.description ? measures.text(localize(entry.description)) : null}
    >
      {resources.length > 0 && (
        <UsesSlot>
          {resources.map((resource) => (
            <ResourceUses key={resource.key} pack={pack} values={data.stats.values} resource={resource} />
          ))}
        </UsesSlot>
      )}
      {lists
        .filter(({ featureId }) => featureId === id)
        .map((list) => (
          <ListPicks key={list.id} list={list} pack={pack} character={character} hidesPicks={isLocked} />
        ))}
    </FeatureRow>
  );
}

type FeatureGroupsViewProps = WidgetProps & {
  groups: readonly EntryGroup[];
  entries: readonly ShownEntry[];
  loose: readonly ChosenList[];
};

export function FeatureGroupsView({ groups, entries, loose, ...props }: FeatureGroupsViewProps) {
  const { pack, character, localize, find } = props;
  const { t } = useLingui();
  const { filter, onFilterChange, level } = useSheetFeatures();
  const traced = new Map(traceEntries(character, find).map((one) => [one.id, one]));
  const byId = new Map(entries.map((one) => [one.id, one]));

  return (
    <FilteredGroups
      groups={[
        ...groups.map((group) => ({
          id: group.id,
          label: group.label ? localize(group.label) : t({ message: 'Other', context: 'features' }),
          content: (
            <FeatureList>
              {group.entryIds.map((id) => (
                <Feature key={id} {...props} shown={byId.get(id)!} traced={traced.get(id)} />
              ))}
            </FeatureList>
          ),
        })),
        ...(loose.length > 0
          ? [
              {
                id: '_choices',
                label: t`Other choices`,
                content: <ChoiceRows lists={loose} pack={pack} character={character} />,
                hasNoFilter: true,
              },
            ]
          : []),
      ]}
      value={filter}
      onValueChange={onFilterChange}
      allLabel={t`All`}
      filterLabel={t`Filter features`}
      headingLevel={level === 5 ? 6 : ((level + 1) as 3 | 4 | 5)}
    />
  );
}
