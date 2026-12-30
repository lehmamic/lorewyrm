import { Tag, Text } from '@lorewyrm/design-system';

import { PluginLines } from '../../links/plugin-text';
import { MarkdownText } from '../../markdown/markdown-text';
import { useMeasures } from '../../measures/use-measures';
import { ValueName } from '../../rule-engine/value-name';
import { bindValue, boundKey } from '../bind-value';
import { boundText } from '../bound-text';
import { isPlayerText } from '../detail-text';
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

export function TextWidget(props: WidgetProps) {
  const { field, source, pack, localize } = props;
  const measures = useMeasures();
  const bound = bindValue(field.bind, source);
  const original = { label: props.label, value: boundText(field, bound, pack, localize) ?? missingValue };
  const { label, value: text } = isPlayerText(field.bind) ? original : measures.labelled(original);
  const lines = text.split('\n').filter((line) => line.trim() !== '');
  const content = (
    <Labelled
      label={label}
      shownLabel={
        isPlayerText(field.bind) ? (
          label
        ) : (
          <ValueName pack={pack} valueKey={boundKey(field.bind)}>
            {label}
          </ValueName>
        )
      }
    >
      {field.widget === 'markdown' ? (
        <MarkdownText>{text}</MarkdownText>
      ) : isPlayerText(field.bind) ? (
        lines.map((line, index) => <Text key={index}>{line}</Text>)
      ) : (
        <PluginLines lines={lines} renderLine={(line) => <Text>{line}</Text>} />
      )}
    </Labelled>
  );

  return bound?.kind === 'text' ? <FullRow>{content}</FullRow> : content;
}
