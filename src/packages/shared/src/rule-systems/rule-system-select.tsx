import { useLingui } from '@lingui/react/macro';

import { Select } from '@lorewyrm/design-system';

import { isActiveRuleSystem, type RuleSystemOption } from './rule-system-option';

type RuleSystemSelectProps = {
  systems: ReadonlyArray<RuleSystemOption>;
  value: string;
  onValueChange: (value: string) => void;
  disabled?: boolean;
  'aria-label'?: string;
};

export function RuleSystemSelect({ systems, value, onValueChange, disabled, ...label }: RuleSystemSelectProps) {
  const { t } = useLingui();

  return (
    <Select
      value={value}
      onValueChange={onValueChange}
      disabled={disabled}
      {...label}
      placeholder={t`Choose a rule system`}
      options={systems.map((system) => ({
        value: system.id,
        label: isActiveRuleSystem(system) ? system.name : t`${system.name} (planned)`,
        disabled: !isActiveRuleSystem(system),
      }))}
    />
  );
}
