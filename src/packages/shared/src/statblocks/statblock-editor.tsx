import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';

import type { Statblock } from '@lorewyrm/plugin-api';

import { useAnnounceUnsavedInput } from '../app-steering/unsaved-input-context';
import { useLocale } from '../i18n/locale-provider';
import type { statblockDocument_statblock$data } from './__generated__/statblockDocument_statblock.graphql';
import { parseStatblockData } from './statblock-data';
import { StatblockForm, type StatblockValues } from './statblock-form';
import { useUpdateStatblockMutation } from './use-update-statblock-mutation';

export type StatblockEditorProps = {
  statblock: statblockDocument_statblock$data;
  definition: Statblock;
  pluginId: string;
  onCancel: () => void;
  onSaved: () => void;
};

function valuesOf({ name, notes, data, view, baseEntryId, baseStatblockId }: StatblockEditorProps['statblock']) {
  const baseData = view?.baseData;

  return {
    name,
    notes: notes ?? '',
    draft: { own: parseStatblockData(data), base: baseData ? parseStatblockData(baseData) : null },
    base:
      baseEntryId || baseStatblockId ? { entryId: baseEntryId ?? null, statblockId: baseStatblockId ?? null } : null,
  } satisfies StatblockValues;
}

export function StatblockEditor({ statblock, definition, pluginId, onCancel, onSaved }: StatblockEditorProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const update = useUpdateStatblockMutation();
  const [initial] = useState<StatblockValues>(() => valuesOf(statblock));
  const [stateVersion] = useState(statblock.stateVersion);
  const [values, setValues] = useState(initial);

  useAnnounceUnsavedInput(JSON.stringify(values) !== JSON.stringify(initial));

  const save = async () => {
    await update.execute({
      id: statblock.id,
      name: values.name,
      data: JSON.stringify(values.draft.own),
      notes: values.notes || null,
      baseEntryId: values.base?.entryId ?? null,
      baseStatblockId: values.base?.statblockId ?? null,
      stateVersion,
      locale,
    });
    onSaved();
  };

  return (
    <StatblockForm
      label={t`Edit stat block`}
      submitLabel={t`Save`}
      values={values}
      change={setValues}
      definition={definition}
      pluginId={pluginId}
      canDetach
      isProcessing={update.isProcessing}
      onSubmit={save}
      onCancel={onCancel}
    />
  );
}
