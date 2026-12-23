import { useLingui } from '@lingui/react/macro';
import { Fragment, type ReactNode } from 'react';

import { Heading, HeadingSize } from '@lorewyrm/design-system';

import { ChoiceColumns, ChoiceHint } from './choices/choice-field.styled';
import { OptionGroupHeader, OptionGroupRoot } from './option-row.styled';
import type { StepOption } from './step-option';

type OptionGroupsProps = {
  options: StepOption[];
  label: string;
  picked: readonly string[];
  children: (option: StepOption) => ReactNode;
};

export function OptionGroups({ options, label, picked, children }: OptionGroupsProps) {
  const { t } = useLingui();
  const columns = (shown: StepOption[]) => (
    <ChoiceColumns>
      {shown.map((option) => (
        <Fragment key={option.id}>{children(option)}</Fragment>
      ))}
    </ChoiceColumns>
  );
  const groups = [...new Map(options.flatMap(({ group }) => (group ? [[group.order, group] as const] : []))).values()];

  if (groups.length < 2) {
    return columns(options);
  }
  const sorted = groups.sort((left, right) => left.order - right.order);
  const ungrouped = options.filter(({ group }) => !group);
  return (
    <>
      {sorted.map(({ order, label: name }) => {
        const shown = options.filter(({ group }) => group?.order === order);
        const count = shown.filter(({ id }) => picked.includes(id)).length;
        return (
          <OptionGroupRoot key={order} aria-label={`${label}: ${name}`}>
            <OptionGroupHeader>
              <Heading level={3} size={HeadingSize.Small}>
                {name}
              </Heading>
              <ChoiceHint>{t`${count} chosen`}</ChoiceHint>
            </OptionGroupHeader>
            {columns(shown)}
          </OptionGroupRoot>
        );
      })}
      {ungrouped.length > 0 && columns(ungrouped)}
    </>
  );
}
