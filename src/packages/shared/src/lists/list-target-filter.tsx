import { useLingui } from '@lingui/react/macro';

import { Combobox, ControlSize } from '@lorewyrm/design-system';

import { type ListTarget, noTarget } from './list-target';

const everyTarget = 'all';

export type ListTargetFilterProps = {
  label: string;
  allLabel: string;
  noneLabel: string;
  searchLabel: string;
  targets: readonly ListTarget[];
  value: string | null;
  onValueChange: (value: string | null) => void;
};

export function ListTargetFilter({
  label,
  allLabel,
  noneLabel,
  searchLabel,
  targets,
  value,
  onValueChange,
}: ListTargetFilterProps) {
  const { t } = useLingui();
  const options = [
    { value: everyTarget, label: allLabel },
    ...targets.map(({ id, name }) => ({ value: id, label: name })),
    { value: noTarget, label: noneLabel },
  ];
  const selected = options.find((option) => option.value === (value ?? everyTarget))?.label ?? allLabel;

  return (
    <Combobox
      size={ControlSize.Small}
      aria-label={`${label}: ${selected}`}
      options={options}
      value={value ?? everyTarget}
      onValueChange={(next) => onValueChange(next === everyTarget ? null : next)}
      placeholder={allLabel}
      searchPlaceholder={searchLabel}
      emptyText={t`Nothing found`}
    />
  );
}
