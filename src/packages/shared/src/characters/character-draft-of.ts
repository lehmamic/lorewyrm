import type { CharacterDraft, CharacterPlay } from '@lorewyrm/plugin-api';

export type AddedEntry = { readonly entryId: string; readonly role: string | null | undefined };

export function characterDraftOf(
  state: string,
  play: CharacterPlay | undefined,
  additions: readonly AddedEntry[],
): CharacterDraft {
  return {
    ...(JSON.parse(state) as CharacterDraft),
    ...(play && { play }),
    ...(additions.length > 0 && {
      additions: additions.map(({ entryId, role }) => ({ id: entryId, ...(role && { as: role }) })),
    }),
  };
}
