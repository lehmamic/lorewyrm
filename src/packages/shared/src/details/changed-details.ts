import type { CharacterDraft } from '@lorewyrm/plugin-api';

export type Details = Readonly<Record<string, string>>;

export type DetailChange = { fieldId: string; text: string | null };

export function detailsOf(character: Pick<CharacterDraft, 'data'> | null): Details {
  const details = (character?.data?.details ?? {}) as Record<string, unknown>;
  return Object.fromEntries(
    Object.entries(details).filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
  );
}

export const storedText = (text: string | undefined) => (text?.trim() ? text : null);

export function changedDetails(before: Details, draft: Details): DetailChange[] {
  return Object.keys(draft).flatMap((fieldId) => {
    const text = storedText(draft[fieldId]);
    return text === storedText(before[fieldId]) ? [] : [{ fieldId, text }];
  });
}
