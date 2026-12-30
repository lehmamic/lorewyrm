import { useLingui } from '@lingui/react/macro';
import type { ReactNode } from 'react';

import { Heading, HeadingSize } from '@lorewyrm/design-system';
import { type OptionGroup, sum } from '@lorewyrm/plugin-api';

import { countOf } from '../features/pick-counts';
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
  const hasRest = known.some(({ group }) => !group);

  if (groups.length === 0 || (groups.length === 1 && !hasRest)) {
    return children(options.filter(isShown));
  }
  const sections: { order: number | undefined; label: string }[] = groups.sort(
    (left, right) => left.order - right.order,
  );
  return (
    <>
      {[...sections, ...(hasRest ? [{ order: undefined, label: t`Other` }] : [])].map(({ order, label: name }) => {
        const members = options.filter(({ group }) => group?.order === order);
        const shown = members.filter(isShown);
        const count = sum(members.map(({ id }) => countOf(picked, id)));
        return shown.length === 0 ? null : (
          <OptionGroupRoot key={order ?? 'other'} aria-label={`${label}: ${name}`}>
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
    </>
  );
}
