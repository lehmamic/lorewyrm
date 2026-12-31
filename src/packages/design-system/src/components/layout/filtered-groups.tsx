import { type ReactNode, useId } from 'react';

import { Heading, type HeadingProps } from '../core/heading';
import { HeadingSize } from '../core/heading-size';
import { ToggleChipGroup, ToggleChipGroupItem } from '../forms/toggle-chip';
import {
  FilteredGroupAside,
  FilteredGroupAsideHead,
  FilteredGroupHead,
  FilteredGroupRoot,
  FilteredGroupsChips,
  FilteredGroupsRoot,
} from './filtered-groups.styled';

export type FilteredGroup = {
  id: string;
  label: string;
  heading?: ReactNode;
  content: ReactNode;
  action?: ReactNode;
  aside?: ReactNode;
  hasNoFilter?: boolean;
};

export type FilteredGroupsFilter = {
  id: string;
  label: string;
  groups: readonly FilteredGroup[];
};

export type FilteredGroupsProps = {
  groups: readonly FilteredGroup[];
  filters?: readonly FilteredGroupsFilter[];
  value: string | null;
  onValueChange: (value: string | null) => void;
  allLabel: string;
  filterLabel: string;
  headingLevel: NonNullable<HeadingProps['level']>;
};

const all = '_all';

export function FilteredGroups({
  groups,
  filters = [],
  value,
  onValueChange,
  allLabel,
  filterLabel,
  headingLevel,
}: FilteredGroupsProps) {
  const headingId = useId();
  const choices: readonly FilteredGroupsFilter[] = [
    ...groups
      .filter(({ hasNoFilter }) => !hasNoFilter)
      .map((group) => ({ id: group.id, label: group.label, groups: [group] })),
    ...filters,
  ];
  const active = choices.length > 1 ? choices.find(({ id }) => id === value) : undefined;

  return (
    <FilteredGroupsRoot>
      {choices.length > 1 && (
        <FilteredGroupsChips>
          <ToggleChipGroup
            type="single"
            aria-label={filterLabel}
            value={active?.id ?? all}
            onValueChange={(next) => onValueChange(next === all ? null : next)}
          >
            <ToggleChipGroupItem value={all}>{allLabel}</ToggleChipGroupItem>
            {choices.map(({ id, label }) => (
              <ToggleChipGroupItem key={id} value={id}>
                {label}
              </ToggleChipGroupItem>
            ))}
          </ToggleChipGroup>
        </FilteredGroupsChips>
      )}
      {(active?.groups ?? groups).map(({ id, label, heading = label, action, aside, content }) => {
        const title = (
          <>
            <Heading level={headingLevel} size={HeadingSize.Small} id={`${headingId}-${id}`}>
              {heading}
            </Heading>
            {action}
          </>
        );
        return (
          <FilteredGroupRoot key={id} aria-labelledby={`${headingId}-${id}`}>
            {aside ? (
              <FilteredGroupAsideHead>
                <FilteredGroupHead>{title}</FilteredGroupHead>
                <FilteredGroupAside>{aside}</FilteredGroupAside>
              </FilteredGroupAsideHead>
            ) : (
              <FilteredGroupHead>{title}</FilteredGroupHead>
            )}
            {content}
          </FilteredGroupRoot>
        );
      })}
    </FilteredGroupsRoot>
  );
}
