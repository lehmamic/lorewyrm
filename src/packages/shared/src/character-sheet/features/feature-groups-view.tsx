import { useLingui } from '@lingui/react/macro';

import { FilteredGroups } from '@lorewyrm/design-system';

import type { ChosenList } from '../../features/chosen-lists';
import { EntryOriginText } from '../../features/entry-origin-text';
import { type EntryGroup, resourceKeysOf } from '../../features/feature-groups';
import { FeatureRow } from '../../features/feature-row';
import { FeatureList, UsesSlot } from '../../features/feature-row.styled';
import { EntryName } from '../../links/entry-name';
import { useMeasures } from '../../measures/use-measures';
import { resourceOf, type ShownEntry } from '../sheet-content';
import { ResourceUses } from '../widgets/resource-uses';
import type { WidgetProps } from '../widgets/widget-props';
import { ChoiceRows } from './choice-rows';
import { useEntryMarks } from './entry-marks';
import { ListPicks, useIsLocked } from './list-picks';
import { levelBelow, useSheetFeatures } from './sheet-features-context';
import { type ShownOrigin, useEntryOrigin } from './use-entry-origin';

type FeatureProps = WidgetProps & { shown: ShownEntry; origin: ShownOrigin | null };

function Feature({ shown, origin, ...props }: FeatureProps) {
  const { id, entry } = shown;
  const { pack, character, data, localize, find } = props;
  const measures = useMeasures();
  const { lists } = useSheetFeatures();
  const marksOf = useEntryMarks(props);
  const isLocked = useIsLocked()(id);
  const name = entry ? localize(entry.name) : id;

  const resources = resourceKeysOf(id, data.stats.actions, find).flatMap(
    (key) => resourceOf(key, { character, data, find }) ?? [],
  );

  return (
    <FeatureRow
      entryId={id}
      name={entry ? <EntryName entryId={id}>{name}</EntryName> : name}
      marks={marksOf(shown)}
      origin={origin && <EntryOriginText from={origin.from} detail={origin.detail} />}
      text={!isLocked && entry?.description ? measures.text(localize(entry.description)) : null}
      summary={!isLocked && entry?.summary ? measures.text(localize(entry.summary)) : null}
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
  const { pack, character, localize } = props;
  const { t } = useLingui();
  const { filter, onFilterChange, level } = useSheetFeatures();
  const originOf = useEntryOrigin(props);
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
                <Feature key={id} {...props} shown={byId.get(id)!} origin={originOf(id)} />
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
      headingLevel={levelBelow(level)}
    />
  );
}
