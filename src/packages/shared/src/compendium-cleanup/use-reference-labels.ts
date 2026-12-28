import { useLingui } from '@lingui/react/macro';

export const ReferencePlace = {
  Character: 'CHARACTER' as ReferencePlace,
  Statblock: 'STATBLOCK' as ReferencePlace,
  Loot: 'LOOT' as ReferencePlace,
  Encounter: 'ENCOUNTER' as ReferencePlace,
  MarkdownLink: 'MARKDOWN_LINK' as ReferencePlace,
};
export type ReferencePlace = 'CHARACTER' | 'STATBLOCK' | 'LOOT' | 'ENCOUNTER' | 'MARKDOWN_LINK';

export const referencePlaces: readonly ReferencePlace[] = Object.values(ReferencePlace);

export function useReferencePlaceLabels(): Record<ReferencePlace, string> {
  const { t } = useLingui();

  return {
    CHARACTER: t`Characters`,
    STATBLOCK: t`NPC stat blocks`,
    LOOT: t`Loot`,
    ENCOUNTER: t`Encounters`,
    MARKDOWN_LINK: t`Links in texts`,
  };
}
