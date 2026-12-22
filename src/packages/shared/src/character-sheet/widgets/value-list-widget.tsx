import {
  DescriptionDetails,
  DescriptionItem,
  DescriptionList,
  DescriptionTerm,
  Tag,
  Text,
} from '@lorewyrm/design-system';

import { valueLabel } from '../../rule-engine/value-label';
import { shownValues } from '../sheet-content';
import { TagRow } from '../sheet-field.styled';
import { Labelled } from './labelled';
import { missingValue, type WidgetProps } from './widget-props';

export function ValueListWidget(props: WidgetProps) {
  const { field, label, pack, localize } = props;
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
            <Tag key={key}>{valueLabel(pack, key, localize)}</Tag>
          ))}
        </TagRow>
      </Labelled>
    );
  }
  return (
    <DescriptionList aria-label={label}>
      {values.map(({ key, value }) => (
        <DescriptionItem key={key}>
          <DescriptionTerm>{valueLabel(pack, key, localize)}</DescriptionTerm>
          <DescriptionDetails>{value}</DescriptionDetails>
        </DescriptionItem>
      ))}
    </DescriptionList>
  );
}
