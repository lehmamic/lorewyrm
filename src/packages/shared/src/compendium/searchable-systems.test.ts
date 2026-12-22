import { describe, expect, it } from 'vitest';

import { RuleSystemStatus } from '../rule-systems/rule-system-option';
import { searchableSystems } from './searchable-systems';

const systems = [
  { id: 'dnd-2024', status: RuleSystemStatus.Active },
  { id: 'tides', status: RuleSystemStatus.Active },
  { id: 'old', status: RuleSystemStatus.Planned },
];
const campaigns = [{ ruleSystem: { id: 'tides' } }];
const idsOf = (...parameters: Parameters<typeof searchableSystems>) =>
  searchableSystems(...parameters).map(({ id }) => id);

describe('searchable systems', () => {
  it('offers the systems of the own campaigns', () => {
    expect(idsOf(campaigns, systems, false)).toEqual(['tides']);
  });

  it('offers every active system to an administrator and without a campaign', () => {
    expect(idsOf(campaigns, systems, true)).toEqual(['dnd-2024', 'tides']);
    expect(idsOf([], systems, false)).toEqual(['dnd-2024', 'tides']);
  });
});
