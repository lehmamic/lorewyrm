import {
  DescriptionDetails,
  DescriptionItem,
  DescriptionList,
  DescriptionTerm,
  Tag,
  Text,
} from '@lorewyrm/design-system';

import { useMeasures } from '../../measures/use-measures';
import { valueLabel } from '../../rule-engine/value-label';
import { shownValues } from '../sheet-content';
import { TagRow } from '../sheet-field.styled';
import { Labelled } from './labelled';
import { missingValue, type WidgetProps } from './widget-props';

export function ValueListWidget(props: WidgetProps) {
  const { field, label, pack, localize } = props;
  const measures = useMeasures();
  const values = shownValues(field, props);

  if (values.length === 0) {
    return (
      <Labelled label={label}>
        <Text>{missingValue}</Text>
      </Labelled>
    );
  }
  if (field.flags) {
    return (
      <Labelled label={label}>
        <TagRow>
          {values.map(({ key }) => (
            <Tag key={key} isWrapping>
              {valueLabel(pack, key, localize)}
            </Tag>
          ))}
        </TagRow>
      </Labelled>
    );
  }
  return (
    <DescriptionList aria-label={label}>
      {values.map(({ key, value }) => {
        const shown = measures.labelled({ label: valueLabel(pack, key, localize), value: String(value) });
        return (
          <DescriptionItem key={key}>
            <DescriptionTerm>{shown.label}</DescriptionTerm>
            <DescriptionDetails>{shown.value}</DescriptionDetails>
          </DescriptionItem>
        );
      })}
    </DescriptionList>
  );
}
