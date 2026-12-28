import { useLingui } from '@lingui/react/macro';
import { Plus } from 'lucide-react';
import { type Ref, useState } from 'react';

import { Button } from '@lorewyrm/design-system';

import { StatblockPicker } from '../statblocks/statblock-picker';
import type { StatblockSource } from '../statblocks/statblock-source';
import type { EntrySearchScope } from '../statblocks/use-entry-search';
import { AddCombatantRoot } from './add-combatant.styled';

type NamedSource = { readonly id: string; readonly name: string };

export type AddCombatantProps = {
  scope: EntrySearchScope;
  statblocks: readonly NamedSource[];
  npcs: readonly NamedSource[];
  toggleRef: Ref<HTMLButtonElement>;
  onAdd: (source: StatblockSource) => void;
};

export function AddCombatant({ scope, statblocks, npcs, toggleRef, onAdd }: AddCombatantProps) {
  const { t } = useLingui();
  const [isPicking, setIsPicking] = useState(false);
  const [addedName, setAddedName] = useState<string | null>(null);

  return (
    <AddCombatantRoot>
      <Button
        ref={toggleRef}
        iconStart={<Plus aria-hidden />}
        aria-expanded={isPicking}
        onClick={() => {
          setIsPicking((current) => !current);
          setAddedName(null);
        }}
      >
        {t`Add opponents and allies`}
      </Button>
      {isPicking && (
        <StatblockPicker
          {...scope}
          label={scope.types ? t`Search monsters, stat blocks and NPCs` : t`Search own stat blocks and NPCs`}
          statblocks={statblocks}
          npcs={npcs}
          value={null}
          status={addedName === null ? t`Pick as many as you need.` : t`Added ${addedName}.`}
          onChange={(source) => {
            onAdd(source);
            setAddedName(source.name);
          }}
        />
      )}
    </AddCombatantRoot>
  );
}
