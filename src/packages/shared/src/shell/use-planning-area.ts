import { useMatch } from 'react-router';

import { AppPath } from '../routing/app-path';

export const PlanningArea = {
  Plan: 'plan' as PlanningArea,
  Npcs: 'npcs' as PlanningArea,
  Statblocks: 'statblocks' as PlanningArea,
  Articles: 'articles' as PlanningArea,
  Encounters: 'encounters' as PlanningArea,
};
export type PlanningArea = 'plan' | 'npcs' | 'statblocks' | 'articles' | 'encounters';

const planningAreas: readonly string[] = Object.values(PlanningArea);

export function useIsPlanning(): boolean {
  const area = useMatch(`${AppPath.Campaigns}/:campaignId/:area/*`)?.params.area;

  return area !== undefined && planningAreas.includes(area);
}
