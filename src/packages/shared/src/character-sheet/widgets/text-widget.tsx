import { Tag, Text } from '@lorewyrm/design-system';

import { MarkdownText } from '../../markdown/markdown-text';
import { useMeasures } from '../../measures/use-measures';
import { bindValue, type BoundValue } from '../bind-value';
import { detailText, isPlayerText } from '../detail-text';
import { FullRow, TagRow } from '../sheet-field.styled';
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

function textOf({ field, pack, localize }: WidgetProps, bound: BoundValue | null): string {
  switch (bound?.kind) {
    case 'value':
      return detailText(field.bind, String(bound.value), pack, localize);
    case 'text':
      return localize(bound.text);
    default:
      return missingValue;
  }
}

export function TextWidget(props: WidgetProps) {
  const { field, source } = props;
  const measures = useMeasures();
  const bound = bindValue(field.bind, source);
  const original = { label: props.label, value: textOf(props, bound) };
  const { label, value: text } = isPlayerText(field.bind) ? original : measures.labelled(original);
  const content = (
    <Labelled label={label}>
      {field.widget === 'markdown' ? (
        <MarkdownText>{text}</MarkdownText>
      ) : (
        text
          .split('\n')
          .filter((line) => line.trim() !== '')
          .map((line, index) => <Text key={index}>{line}</Text>)
      )}
    </Labelled>
  );

  return bound?.kind === 'text' ? <FullRow>{content}</FullRow> : content;
}
