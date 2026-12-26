import { type ReactNode, useId } from 'react';

import { Heading, type HeadingProps } from '../core/heading';
import { HeadingSize } from '../core/heading-size';
import { ToggleChipGroup, ToggleChipGroupItem } from '../forms/toggle-chip';
import { FilteredGroupHead, FilteredGroupRoot, FilteredGroupsRoot } from './filtered-groups.styled';

export type FilteredGroup = {
  id: string;
  label: string;
  content: ReactNode;
  action?: ReactNode;
  hasNoFilter?: boolean;
};

export type FilteredGroupsProps = {
  groups: readonly FilteredGroup[];
  value: string | null;
  onValueChange: (value: string | null) => void;
  allLabel: string;
  filterLabel: string;
  headingLevel: NonNullable<HeadingProps['level']>;
};

const all = '_all';

export function FilteredGroups({
  groups,
  value,
  onValueChange,
  allLabel,
  filterLabel,
  headingLevel,
}: FilteredGroupsProps) {
  const headingId = useId();
  const filters = groups.filter(({ hasNoFilter }) => !hasNoFilter);
  const active = filters.length > 1 ? filters.find(({ id }) => id === value) : undefined;

  return (
    <FilteredGroupsRoot>
      {filters.length > 1 && (
        <ToggleChipGroup
          type="single"
          aria-label={filterLabel}
          value={active?.id ?? all}
          onValueChange={(next) => onValueChange(next === all ? null : next)}
        >
          <ToggleChipGroupItem value={all}>{allLabel}</ToggleChipGroupItem>
          {filters.map(({ id, label }) => (
            <ToggleChipGroupItem key={id} value={id}>
              {label}
            </ToggleChipGroupItem>
          ))}
        </ToggleChipGroup>
      )}
      {(active ? [active] : groups).map(({ id, label, action, content }) => (
        <FilteredGroupRoot key={id} aria-labelledby={`${headingId}-${id}`}>
          <FilteredGroupHead>
            <Heading level={headingLevel} size={HeadingSize.Small} id={`${headingId}-${id}`}>
              {label}
            </Heading>
            {action}
          </FilteredGroupHead>
          {content}
        </FilteredGroupRoot>
      ))}
    </FilteredGroupsRoot>
  );
}
