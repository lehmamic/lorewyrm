import { Tag, Text } from '@dm-tool/design-system';

import { MarkdownText } from '../../markdown/markdown-text';
import { bindValue } from '../bind-value';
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
  const text = bound?.kind === 'value' ? String(bound.value) : missingValue;
  const detail = (pack.workflows ?? [])
    .flatMap(({ steps }) => steps.flatMap((step) => step.fields ?? []))
    .find(({ id }) => field.bind === `data.details.${id}`);
  const option = detail?.options?.find(({ id }) => id === text);
  return option ? localize(option.label) : text;
}

export function TextWidget(props: WidgetProps) {
  const { field, label } = props;
  const text = textOf(props);

  return (
    <Labelled label={label}>
      {field.widget === 'markdown' ? <MarkdownText>{text}</MarkdownText> : <Text>{text}</Text>}
    </Labelled>
  );
}
