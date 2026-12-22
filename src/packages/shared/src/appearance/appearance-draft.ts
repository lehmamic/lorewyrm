import { CoverColor } from '@lorewyrm/design-system';

import { toAppearanceColor, toCoverColor } from './appearance-color';

export type AppearanceDraft = {
  color: CoverColor;
  coverImageId: string | null;
};

export const defaultAppearance: AppearanceDraft = { color: CoverColor.Indigo, coverImageId: null };

export function appearanceDraftOf(appearance: {
  readonly color: string;
  readonly coverImageId?: string | null;
}): AppearanceDraft {
  return { color: toCoverColor(appearance.color), coverImageId: appearance.coverImageId ?? null };
}

export function toAppearanceInput(draft: AppearanceDraft) {
  return { color: toAppearanceColor(draft.color), coverImageId: draft.coverImageId };
}
