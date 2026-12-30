export type RuleSystemOption = {
  readonly id: string;
  readonly name: string;
  readonly status: string;
  readonly officialSettings: ReadonlyArray<string>;
  readonly maxStartLevel?: number;
};

export const RuleSystemStatus = {
  Active: 'ACTIVE' as RuleSystemStatus,
  Planned: 'PLANNED' as RuleSystemStatus,
};
export type RuleSystemStatus = 'ACTIVE' | 'PLANNED';

export function isActiveRuleSystem(system: RuleSystemOption): boolean {
  return system.status === RuleSystemStatus.Active;
}

export function firstActiveRuleSystem(systems: ReadonlyArray<RuleSystemOption>): string {
  return systems.find(isActiveRuleSystem)?.id ?? '';
}
