import { RuleSystemStatus } from '../rule-systems/rule-system-option';

type CampaignSystem = { readonly ruleSystem: { readonly id: string } };

export function searchableSystems<T extends { readonly id: string; readonly status: string }>(
  campaigns: readonly CampaignSystem[],
  systems: readonly T[],
  isAdministrator: boolean,
): T[] {
  const ownIds = new Set(campaigns.map(({ ruleSystem }) => ruleSystem.id));

  return systems.filter(({ id, status }) =>
    ownIds.size > 0 && !isAdministrator ? ownIds.has(id) : status === RuleSystemStatus.Active,
  );
}
