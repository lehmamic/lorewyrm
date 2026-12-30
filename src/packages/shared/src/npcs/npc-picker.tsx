import { useLingui } from '@lingui/react/macro';

import { Combobox, Field } from '@lorewyrm/design-system';

import type { NpcChoice } from './use-npc-choices';

type NpcPickerProps = { npcs: readonly NpcChoice[]; onPick: (npcId: string) => void; label?: string };

export function NpcPicker({ npcs, onPick, label }: NpcPickerProps) {
  const { t } = useLingui();

  return (
    <Field label={label ?? t`Add an NPC`}>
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
