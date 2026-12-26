import { useId } from 'react';

import { Field, Heading, HeadingSize } from '@lorewyrm/design-system';
import type { WorkflowField } from '@lorewyrm/plugin-api';

import { detailsOf } from '../../details/changed-details';
import { detailGroups } from '../../details/detail-groups';
import { DetailInput } from '../../details/detail-input';
import { useLocalize } from '../../rule-engine/use-localize';
import { NameField } from './name-field';
import type { StepProps } from './step-props';
import { DetailFields, TextFields } from './text-step.styled';

export function TextStep({ step, state, issues, asksForName, pack, dispatch }: StepProps) {
  const headingId = useId();
  const localize = useLocalize();
  const details = detailsOf(state.character);
  const fields = step.fields ?? [];
  const groups = detailGroups(pack, state.character);
  const sections = (pack.sheet?.sections ?? []).flatMap((section) => {
    const group = groups.get(section.id);
    const ids = group
      ? [...group.facts.flatMap((fact) => (fact.kind === 'detail' ? [fact.field] : [])), ...group.texts]
      : [];
    const grouped = ids.flatMap(({ id, label }) => {
      const field = fields.find((one) => one.id === id);
      return field ? [{ ...field, label }] : [];
    });
    return grouped.length > 0 ? [{ section, grouped }] : [];
  });
  const groupedIds = new Set(sections.flatMap(({ grouped }) => grouped.map(({ id }) => id)));

  const inputOf = (field: WorkflowField) => (
    <Field key={field.id} label={localize(field.label)}>
      <DetailInput
        field={{ isLong: field.multiline === true, options: field.options, maxLength: field.maxLength }}
        text={details[field.id] ?? ''}
        cutsAtMaximum
        onChange={(next) => dispatch({ type: 'setDetail', field: field.id, text: next })}
      />
    </Field>
  );

  return (
    <TextFields>
      {asksForName && <NameField state={state} issues={issues} dispatch={dispatch} />}
      {fields.filter(({ id }) => !groupedIds.has(id)).map(inputOf)}
      {sections.map(({ section, grouped }) => (
        <DetailFields key={section.id} role="group" aria-labelledby={`${headingId}-${section.id}`}>
          <Heading level={3} size={HeadingSize.Small} id={`${headingId}-${section.id}`}>
            {localize(section.label)}
          </Heading>
          {grouped.map(inputOf)}
        </DetailFields>
      ))}
    </TextFields>
  );
}
