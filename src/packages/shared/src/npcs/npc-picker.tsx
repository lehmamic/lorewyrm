import { useLingui } from '@lingui/react/macro';

import { Combobox, Field } from '@lorewyrm/design-system';

import type { NpcChoice } from './use-npc-choices';

export function NpcPicker({ npcs, onPick }: { npcs: readonly NpcChoice[]; onPick: (npcId: string) => void }) {
  const { t } = useLingui();

  return (
    <Field label={t`Add an NPC`}>
      <Combobox
        options={npcs.map(({ id, name, role, searchTexts }) => ({
          value: id,
          label: name,
          description: role ?? undefined,
          keywords: [...(role ? [role] : []), ...searchTexts],
        }))}
        value={null}
        onValueChange={onPick}
        placeholder={t`Pick an NPC`}
        searchPlaceholder={t`Search NPCs`}
        emptyText={t`No NPC found`}
      />
    </Field>
  );
}
