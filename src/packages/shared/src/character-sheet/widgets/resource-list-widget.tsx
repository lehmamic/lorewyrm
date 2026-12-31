import { Text } from '@lorewyrm/design-system';

import { ValueName } from '../../rule-engine/value-name';
import { boundKey } from '../bind-value';
import { shownResources } from '../sheet-content';
import { Labelled } from './labelled';
import { ResourceGrid } from './resource-list-widget.styled';
import { ResourceUses } from './resource-uses';
import { missingValue, type WidgetProps } from './widget-props';

export function ResourceListWidget(props: WidgetProps) {
  const { field, isDense, label, pack, data } = props;
  const resources = shownResources(field, props);
  const shownLabel = (
    <ValueName pack={pack} valueKey={boundKey(field.bind)}>
      {label}
    </ValueName>
  );

  if (field.marks && isDense) {
    return null;
  }
  if (resources.length === 0) {
    return (
      <Labelled label={label} shownLabel={shownLabel}>
        <Text>{missingValue}</Text>
      </Labelled>
    );
  }
  const grid = (
    <ResourceGrid role="group" aria-label={label}>
      {resources.map((resource) => (
        <ResourceUses
          key={resource.key}
          pack={pack}
          values={data.stats.values}
          resource={resource}
          marks={field.marks}
        />
      ))}
    </ResourceGrid>
  );
  return field.marks ? (
    <Labelled label={label} shownLabel={shownLabel}>
      {grid}
    </Labelled>
  ) : (
    grid
  );
}
