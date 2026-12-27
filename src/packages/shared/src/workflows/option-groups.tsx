import { useLingui } from '@lingui/react/macro';
import type { ReactNode } from 'react';

import { Heading, HeadingSize } from '@lorewyrm/design-system';
import type { OptionGroup } from '@lorewyrm/plugin-api';

import { ChoiceHint } from './choices/choice-field.styled';
import { OptionGroupHeader, OptionGroupRoot } from './option-row.styled';

type OptionGroupsProps<TOption> = {
  options: TOption[];
  // All options of the choice, so that the headings do not depend on what is closed.
  known?: TOption[];
  label: string;
  picked: readonly string[];
  // Hides cards without moving the others to another place in the document.
  isShown?: (option: TOption) => boolean;
  children: (options: TOption[]) => ReactNode;
};

export function OptionGroups<TOption extends { id: string; group?: OptionGroup }>({
  options,
  known = options,
  label,
  picked,
  isShown = () => true,
  children,
}: OptionGroupsProps<TOption>) {
  const { t } = useLingui();
  const groups = [...new Map(known.flatMap(({ group }) => (group ? [[group.order, group] as const] : []))).values()];
  const ungrouped = options.filter(({ group }) => !group);

  if (groups.length === 0 || (groups.length === 1 && known.every(({ group }) => group))) {
    return children(options.filter(isShown));
  }
  return (
    <>
      {groups
        .sort((left, right) => left.order - right.order)
        .map(({ order, label: name }) => {
          const members = options.filter(({ group }) => group?.order === order);
          const shown = members.filter(isShown);
          const count = members.filter(({ id }) => picked.includes(id)).length;
          return shown.length === 0 ? null : (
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
      {ungrouped.some(isShown) && children(ungrouped.filter(isShown))}
    </>
  );
}
