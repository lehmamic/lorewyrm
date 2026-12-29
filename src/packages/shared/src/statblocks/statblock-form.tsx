import { useLingui } from '@lingui/react/macro';
import { Unlink } from 'lucide-react';
import { type FormEvent, type ReactNode, useMemo } from 'react';

import { Button, ButtonVariant, Card, ControlSize, Field, HeadingSize, Input } from '@lorewyrm/design-system';
import type { Statblock } from '@lorewyrm/plugin-api';

import { useErrorToast } from '../feedback/use-error-toast';
import { MarkdownInput } from '../markdown/markdown-input';
import { HeaderLineHeading } from '../plugin-display/header-line.styled';
import { PluginDisplay } from '../plugin-display/plugin-display';
import { PluginDisplaySurface } from '../plugin-display/plugin-display-surface';
import { useRuleEntries } from '../rule-engine/rule-entries/rule-entries-context';
import { BaseMissingAlert } from './base-missing-alert';
import { StatblockBody } from './statblock-body';
import { isChanged, resetValue, resolveDraft, setValue, type StatblockDraft } from './statblock-data';
import {
  EditorActions,
  EditorForm,
  EditorGrid,
  EditorLayout,
  EditorPreview,
  FieldGrid,
} from './statblock-editor.styled';
import { StatblockField } from './statblock-field';
import { useStatblockView } from './use-statblock-view';

export type StatblockBase = { entryId: string | null; statblockId: string | null };

export type StatblockValues = { name: string; notes: string; draft: StatblockDraft; base: StatblockBase | null };

export type StatblockFormProps = {
  label: string;
  submitLabel: string;
  values: StatblockValues;
  change: (update: (current: StatblockValues) => StatblockValues) => void;
  definition: Statblock;
  pluginId: string;
  start?: ReactNode;
  canDetach?: boolean;
  isReady?: boolean;
  isProcessing: boolean;
  onSubmit: () => Promise<void>;
  onCancel: () => void;
};

export function StatblockForm({
  label,
  submitLabel,
  values: { name, notes, draft, base },
  change,
  definition,
  pluginId,
  start,
  canDetach = false,
  isReady = true,
  isProcessing,
  onSubmit,
  onCancel,
}: StatblockFormProps) {
  const { t } = useLingui();
  const showError = useErrorToast();
  const theme = useRuleEntries()?.pack.theme;
  const data = useMemo(() => resolveDraft(draft), [draft]);
  const state = useStatblockView(pluginId, data);
  const set = (patch: Partial<StatblockValues>) => change((current) => ({ ...current, ...patch }));
  const changeDraft = (update: (current: StatblockDraft) => StatblockDraft) =>
    change((current) => ({ ...current, draft: update(current.draft) }));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit().catch(showError);
  };

  return (
    <EditorForm onSubmit={submit} aria-label={label}>
      <EditorLayout>
        <EditorGrid>
          {start}
          {base && draft.base === null && <BaseMissingAlert />}
          <Field label={t`Name`} required>
            <Input
              value={name}
              autoFocus={start !== undefined}
              onChange={(event) => set({ name: event.target.value })}
              required
              maxLength={120}
            />
          </Field>
          <FieldGrid>
            {definition.fields.map((field) => (
              <StatblockField
                key={field.id}
                field={field}
                data={data}
                base={draft.base}
                isChanged={isChanged(draft, field.id) || Boolean(field.marks && isChanged(draft, field.marks.id))}
                suggestions={state.view?.suggestions?.[field.id]}
                onChange={(id, value) => changeDraft((current) => setValue(current, id, value))}
                onReset={() =>
                  changeDraft((current) => {
                    const reset = resetValue(current, field.id);
                    return field.marks ? resetValue(reset, field.marks.id) : reset;
                  })
                }
              />
            ))}
          </FieldGrid>
          <Field label={t`Notes`} description={t`Only for you, below the stat block.`}>
            <MarkdownInput value={notes} onChange={(text) => set({ notes: text })} minRows={4} />
          </Field>
        </EditorGrid>
        <EditorPreview aria-label={t`Stat block preview`}>
          <EditorActions>
            <Button
              type="submit"
              variant={ButtonVariant.Primary}
              isLoading={isProcessing}
              disabled={!isReady || name.trim() === ''}
            >
              {submitLabel}
            </Button>
            <Button type="button" variant={ButtonVariant.Ghost} disabled={isProcessing} onClick={onCancel}>
              {t`Cancel`}
            </Button>
            {canDetach && base && (
              <Button
                size={ControlSize.Small}
                iconStart={<Unlink aria-hidden />}
                onClick={() => set({ draft: { own: data, base: null }, base: null })}
              >
                {t`Detach from the base`}
              </Button>
            )}
          </EditorActions>
          <PluginDisplay theme={theme} surface={PluginDisplaySurface.Bare}>
            <Card>
              <HeaderLineHeading level={2} size={HeadingSize.Large}>
                {name}
              </HeaderLineHeading>
              <StatblockBody {...state} />
            </Card>
          </PluginDisplay>
        </EditorPreview>
      </EditorLayout>
    </EditorForm>
  );
}
