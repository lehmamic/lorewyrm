import { useLingui } from '@lingui/react/macro';
import { type FormEvent, useId, useState } from 'react';

import { Button, Field, Input, Select, SettingRow } from '@lorewyrm/design-system';

import { type AgentEffort, type AgentSettings, type AgentView, modelNamePattern } from '../../../preload/agent-api';
import { InlineForm, RowDetail } from './agent-settings.styled';

const automatic = 'automatic';
const other = 'other';

export type AgentModelRowsProps = { agent: AgentView; onChange: (settings: AgentSettings) => void };

export function AgentModelRows({ agent: { models, efforts, settings }, onChange }: AgentModelRowsProps) {
  const { t } = useLingui();
  const modelLabelId = useId();
  const effortLabelId = useId();
  const { model, effort } = settings;
  const isOwnModel = model !== undefined && !models.some(({ id }) => id === model);
  const [isOther, setIsOther] = useState(isOwnModel);
  const [name, setName] = useState(isOwnModel ? model : '');
  const [isRefused, setIsRefused] = useState(false);
  const effortTexts: Record<AgentEffort, string> = { low: t`Low`, normal: t`Normal`, high: t`High` };

  function pickModel(value: string) {
    setIsOther(value === other);
    if (value !== other) {
      onChange({ ...settings, model: value === automatic ? undefined : value });
    }
  }

  function saveName(event: FormEvent) {
    event.preventDefault();
    const isValid = modelNamePattern.test(name.trim());
    setIsRefused(!isValid);
    if (isValid) {
      onChange({ ...settings, model: name.trim() });
    }
  }

  return (
    <>
      <SettingRow label={t`Model`} hint={t`Counts from the next session on.`} labelId={modelLabelId}>
        <Select
          aria-labelledby={modelLabelId}
          value={isOther ? other : (model ?? automatic)}
          onValueChange={pickModel}
          options={[
            { value: automatic, label: t`Automatic` },
            ...models.map(({ id, label }) => ({ value: id, label })),
            { value: other, label: t`Other model` },
          ]}
        />
      </SettingRow>
      {isOther && (
        <RowDetail>
          <InlineForm onSubmit={saveName}>
            <Field label={t`Name of the model`} error={isRefused ? t`This is not a model name.` : undefined}>
              <Input value={name} autoComplete="off" onChange={(event) => setName(event.target.value)} />
            </Field>
            <Button type="submit" disabled={!name.trim() || name.trim() === model}>
              {t`Use`}
            </Button>
          </InlineForm>
        </RowDetail>
      )}
      {efforts.length > 0 && (
        <SettingRow label={t`Effort`} hint={t`More effort takes longer.`} labelId={effortLabelId}>
          <Select
            aria-labelledby={effortLabelId}
            value={effort ?? automatic}
            onValueChange={(value) =>
              onChange({ ...settings, effort: value === automatic ? undefined : (value as AgentEffort) })
            }
            options={[
              { value: automatic, label: t`Automatic` },
              ...efforts.map((value) => ({ value, label: effortTexts[value] })),
            ]}
          />
        </SettingRow>
      )}
    </>
  );
}
