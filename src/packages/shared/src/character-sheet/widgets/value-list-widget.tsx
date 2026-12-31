import {
  DescriptionDetails,
  DescriptionItem,
  DescriptionList,
  DescriptionListLayout,
  DescriptionTerm,
  Tag,
  Text,
} from '@lorewyrm/design-system';

import { unitAtValue } from '../../measures/convert-labelled';
import { useMeasures } from '../../measures/use-measures';
import { valueLabel } from '../../rule-engine/value-label';
import { ValueName } from '../../rule-engine/value-name';
import { boundKey } from '../bind-value';
import { shownValues } from '../sheet-content';
import { TagRow } from '../sheet-field.styled';
import { Labelled } from './labelled';
import { missingValue, type WidgetProps } from './widget-props';

export function ValueListWidget(props: WidgetProps) {
  const { field, label, layout, pack, localize } = props;
  const measures = useMeasures();
  const values = shownValues(field, props);
  const shownLabel = (
    <ValueName pack={pack} valueKey={boundKey(field.bind)}>
      {label}
    </ValueName>
  );

  if (values.length === 0) {
    return (
      <Labelled label={label} shownLabel={shownLabel}>
        <Text>{missingValue}</Text>
      </Labelled>
    );
  }
  if (field.flags) {
    return (
      <Labelled label={label} shownLabel={shownLabel}>
        <TagRow>
          {values.map(({ key }) => (
            <Tag key={key} isWrapping>
              <ValueName pack={pack} valueKey={key}>
                {valueLabel(pack, key, localize)}
              </ValueName>
            </Tag>
          ))}
        </TagRow>
      </Labelled>
    );
  }
  const isRows = layout === 'list';
  return (
    <DescriptionList aria-label={label} layout={isRows ? DescriptionListLayout.Beside : DescriptionListLayout.Grid}>
      {values.map(({ key, value }) => {
        const converted = measures.labelled({ label: valueLabel(pack, key, localize), value: String(value) });
        const shown = isRows ? unitAtValue(converted) : converted;
        return (
          <DescriptionItem key={key}>
            <DescriptionTerm>
              <ValueName pack={pack} valueKey={key}>
                {shown.label}
              </ValueName>
            </DescriptionTerm>
            <DescriptionDetails>{shown.value}</DescriptionDetails>
          </DescriptionItem>
        );
      })}
    </DescriptionList>
  );
}
