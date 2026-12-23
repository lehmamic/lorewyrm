import { Tag, Text } from '@lorewyrm/design-system';

import { MarkdownText } from '../../markdown/markdown-text';
import { useMeasures } from '../../measures/use-measures';
import { bindValue } from '../bind-value';
import { detailText, isPlayerText } from '../detail-text';
import { TagRow } from '../sheet-field.styled';
import { Labelled } from './labelled';
import { missingValue, type WidgetProps } from './widget-props';

export function TagsWidget({ field, label, source }: WidgetProps) {
  const bound = bindValue(field.bind, source);
  const tags = bound?.kind === 'tags' ? bound.tags : [];

  return (
    <Labelled label={label}>
      {tags.length === 0 ? (
        <Text>{missingValue}</Text>
      ) : (
        <TagRow>
          {tags.map((tag) => (
            <Tag key={tag}>{tag}</Tag>
          ))}
        </TagRow>
      )}
    </Labelled>
  );
}

function textOf({ field, source, pack, localize }: WidgetProps): string {
  const bound = bindValue(field.bind, source);
  return bound?.kind === 'value' ? detailText(field.bind, String(bound.value), pack, localize) : missingValue;
}

export function TextWidget(props: WidgetProps) {
  const { field } = props;
  const measures = useMeasures();
  const original = { label: props.label, value: textOf(props) };
  const { label, value: text } = isPlayerText(field.bind) ? original : measures.labelled(original);

  return (
    <Labelled label={label}>
      {field.widget === 'markdown' ? <MarkdownText>{text}</MarkdownText> : <Text>{text}</Text>}
    </Labelled>
  );
}
