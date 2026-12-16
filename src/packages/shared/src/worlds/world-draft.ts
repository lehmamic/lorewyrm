import { type AppearanceDraft, defaultAppearance, toAppearanceInput } from '../appearance/appearance-draft';

export const WorldDraftKind = {
  Own: 'OWN' as WorldDraftKind,
  OfficialSetting: 'OFFICIAL_SETTING' as WorldDraftKind,
};
export type WorldDraftKind = 'OWN' | 'OFFICIAL_SETTING';

export type WorldDraft = {
  kind: WorldDraftKind;
  name: string;
  ruleSystemId: string;
  settingName: string;
  description: string;
  appearance: AppearanceDraft;
};

export function emptyWorldDraft(ruleSystemId: string): WorldDraft {
  return {
    kind: WorldDraftKind.Own,
    name: '',
    ruleSystemId,
    settingName: '',
    description: '',
    appearance: defaultAppearance,
  };
}

export function isWorldDraftValid(draft: WorldDraft): boolean {
  return draft.kind === WorldDraftKind.Own
    ? draft.name.trim().length > 0
    : draft.ruleSystemId.length > 0 && draft.settingName.trim().length > 0;
}

export function toWorldDraftInput(draft: WorldDraft) {
  const isOwn = draft.kind === WorldDraftKind.Own;

  return {
    kind: draft.kind,
    name: isOwn ? draft.name.trim() : null,
    ruleSystemId: isOwn ? null : draft.ruleSystemId,
    settingName: isOwn ? null : draft.settingName,
    description: draft.description.trim() || null,
    appearance: toAppearanceInput(draft.appearance),
  };
}
