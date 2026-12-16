import { type AppearanceDraft, defaultAppearance } from '../appearance/appearance-draft';
import { CampaignKind } from './use-campaign-labels';

export type CampaignBasicsDraft = {
  kind: CampaignKind;
  name: string;
  pitch: string;
  ruleSystemId: string;
  startLevel: number | null;
  appearance: AppearanceDraft;
};

export function emptyCampaignBasics(ruleSystemId: string): CampaignBasicsDraft {
  return {
    kind: CampaignKind.Campaign,
    name: '',
    pitch: '',
    ruleSystemId,
    startLevel: 1,
    appearance: defaultAppearance,
  };
}

export function isCampaignBasicsValid(basics: CampaignBasicsDraft): boolean {
  return (
    basics.name.trim().length > 0 &&
    basics.ruleSystemId.length > 0 &&
    basics.startLevel !== null &&
    basics.startLevel >= 1 &&
    basics.startLevel <= 20
  );
}
