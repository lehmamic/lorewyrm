import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';

import { Field, Select, Spinner, toast, Tone } from '@lorewyrm/design-system';

import { useErrorToast } from '../feedback/use-error-toast';
import { QueryBoundary } from '../relay/query-boundary';
import { useChangeCharacterOwnerMutation } from './use-change-character-owner-mutation';
import { noPlayer, usePlayerOptions } from './use-player-options';

type DraftPlayerFieldProps = {
  characterId: string;
  campaignId: string;
  ownerId: string | null;
  runAfterSave: (change: () => Promise<unknown>) => Promise<boolean>;
};

function PlayerSelect({ characterId, campaignId, ownerId, runAfterSave }: DraftPlayerFieldProps) {
  const { t } = useLingui();
  const options = usePlayerOptions(campaignId);
  const { execute } = useChangeCharacterOwnerMutation();
  const showError = useErrorToast();
  const [chosen, setChosen] = useState<string | null>(null);
  const value = chosen ?? ownerId ?? noPlayer;

  const change = async (next: string) => {
    setChosen(next);
    try {
      const input = { id: characterId, ownerId: next === noPlayer ? null : next };
      if (!(await runAfterSave(() => execute({ input })))) {
        toast({ title: t`The last changes are not saved yet. Try again.`, tone: Tone.Danger });
      }
    } catch (error) {
      showError(error);
    } finally {
      setChosen(null);
    }
  };

  return (
    <Field
      label={t`Who plays this character?`}
      description={
        value === noPlayer ? t`Only the game masters see this character until you give it to a player.` : undefined
      }
    >
      <Select options={options} value={value} disabled={chosen !== null} onValueChange={(next) => void change(next)} />
    </Field>
  );
}

export function DraftPlayerField(props: DraftPlayerFieldProps) {
  const { t } = useLingui();

  return (
    <QueryBoundary fallback={<Spinner label={t`Loading`} />} errorFallback={null}>
      <PlayerSelect {...props} />
    </QueryBoundary>
  );
}
