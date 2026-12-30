import { useLingui } from '@lingui/react/macro';
import { Plus } from 'lucide-react';
import { type Ref, useState } from 'react';

import { Button } from '@lorewyrm/design-system';

import { AddCombatantRoot } from '../encounters/add-combatant.styled';
import { StatblockPicker } from '../statblocks/statblock-picker';
import type { EntrySearchScope } from '../statblocks/use-entry-search';

type AddHazardProps = {
  scope: EntrySearchScope;
  toggleRef: Ref<HTMLButtonElement>;
  onAdd: (entry: { id: string; name: string }) => void;
};

export function AddHazard({ scope, toggleRef, onAdd }: AddHazardProps) {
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
        {t`Add hazards and objects`}
      </Button>
      {isPicking && (
        <StatblockPicker
          {...scope}
          label={t`Search hazards and objects`}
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
