import { useLingui } from '@lingui/react/macro';
import type { ReactNode } from 'react';

import { Heading, HeadingSize } from '@lorewyrm/design-system';
import type { OptionGroup } from '@lorewyrm/plugin-api';

import { ChoiceHint } from './choices/choice-field.styled';
import { OptionGroupHeader, OptionGroupRoot } from './option-row.styled';

type OptionGroupsProps<TOption> = {
  options: TOption[];
  label: string;
  picked: readonly string[];
  children: (options: TOption[]) => ReactNode;
};

export function OptionGroups<TOption extends { id: string; group?: OptionGroup }>({
  options,
  label,
  picked,
  children,
}: OptionGroupsProps<TOption>) {
  const { t } = useLingui();
  const groups = [...new Map(options.flatMap(({ group }) => (group ? [[group.order, group] as const] : []))).values()];
  const ungrouped = options.filter(({ group }) => !group);

  if (groups.length === 0 || (groups.length === 1 && ungrouped.length === 0)) {
    return children(options);
  }
  return (
    <>
      {groups
        .sort((left, right) => left.order - right.order)
        .map(({ order, label: name }) => {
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
              {children(shown)}
            </OptionGroupRoot>
          );
        })}
      {ungrouped.length > 0 && children(ungrouped)}
    </>
  );
}
