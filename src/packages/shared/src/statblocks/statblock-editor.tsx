import { useLingui } from '@lingui/react/macro';
import { Unlink } from 'lucide-react';
import { type FormEvent, useMemo, useState } from 'react';

import { Button, ButtonVariant, Card, ControlSize, Field, HeadingSize, Input } from '@lorewyrm/design-system';
import type { Statblock } from '@lorewyrm/plugin-api';

import { useAnnounceUnsavedInput } from '../app-steering/unsaved-input-context';
import { useErrorToast } from '../feedback/use-error-toast';
import { useLocale } from '../i18n/locale-provider';
import { MarkdownInput } from '../markdown/markdown-input';
import { HeaderLineHeading } from '../plugin-display/header-line.styled';
import { PluginDisplay } from '../plugin-display/plugin-display';
import { PluginDisplaySurface } from '../plugin-display/plugin-display-surface';
import { useRuleEntries } from '../rule-engine/rule-entries/rule-entries-context';
import type { statblockDocument_statblock$data } from './__generated__/statblockDocument_statblock.graphql';
import { BaseMissingAlert } from './base-missing-alert';
import { StatblockBody } from './statblock-body';
import {
  isChanged,
  parseStatblockData,
  resetValue,
  resolveDraft,
  setValue,
  type StatblockDraft,
} from './statblock-data';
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
import { useUpdateStatblockMutation } from './use-update-statblock-mutation';

export type StatblockEditorProps = {
  statblock: statblockDocument_statblock$data;
  definition: Statblock;
  pluginId: string;
  onCancel: () => void;
  onSaved: () => void;
};

function draftOf(statblock: statblockDocument_statblock$data): StatblockDraft {
  const baseData = statblock.view?.baseData;

  return { own: parseStatblockData(statblock.data), base: baseData ? parseStatblockData(baseData) : null };
}

export function StatblockEditor({ statblock, definition, pluginId, onCancel, onSaved }: StatblockEditorProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const showError = useErrorToast();
  const update = useUpdateStatblockMutation();
  const theme = useRuleEntries()?.pack.theme;
  const [name, setName] = useState(statblock.name);
  const [notes, setNotes] = useState(statblock.notes ?? '');
  const [base] = useState({ entryId: statblock.baseEntryId, statblockId: statblock.baseStatblockId });
  const [initial] = useState(() => ({
    name: statblock.name,
    notes: statblock.notes ?? '',
    draft: draftOf(statblock),
    hasBase: Boolean(base.entryId ?? base.statblockId),
  }));
  const [stateVersion] = useState(statblock.stateVersion);
  const [draft, setDraft] = useState(initial.draft);
  const [hasBase, setHasBase] = useState(initial.hasBase);
  const data = useMemo(() => resolveDraft(draft), [draft]);
  const state = useStatblockView(pluginId, data);

  useAnnounceUnsavedInput(JSON.stringify({ name, notes, draft, hasBase }) !== JSON.stringify(initial));

  const detach = () => {
    setDraft({ own: data, base: null });
    setHasBase(false);
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();

    try {
      await update.execute({
        id: statblock.id,
        name,
        data: JSON.stringify(draft.own),
        notes: notes || null,
        baseEntryId: hasBase ? base.entryId : null,
        baseStatblockId: hasBase ? base.statblockId : null,
        stateVersion,
        locale,
      });
      onSaved();
    } catch (error) {
      showError(error);
    }
  };

  return (
    <EditorForm onSubmit={(event) => void save(event)} aria-label={t`Edit stat block`}>
      <EditorLayout>
        <EditorGrid>
          {hasBase && draft.base === null && <BaseMissingAlert />}
          <Field label={t`Name`} required>
            <Input value={name} onChange={(event) => setName(event.target.value)} required maxLength={120} />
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
                onChange={(id, value) => setDraft((current) => setValue(current, id, value))}
                onReset={() =>
                  setDraft((current) => {
                    const reset = resetValue(current, field.id);
                    return field.marks ? resetValue(reset, field.marks.id) : reset;
                  })
                }
              />
            ))}
          </FieldGrid>
          <Field label={t`Notes`} description={t`Only for you, below the stat block.`}>
            <MarkdownInput value={notes} onChange={setNotes} minRows={4} />
          </Field>
        </EditorGrid>
        <EditorPreview aria-label={t`Stat block preview`}>
          <EditorActions>
            <Button type="submit" variant={ButtonVariant.Primary} disabled={update.isProcessing || name.trim() === ''}>
              {t`Save`}
            </Button>
            <Button type="button" variant={ButtonVariant.Ghost} onClick={onCancel}>
              {t`Cancel`}
            </Button>
            {hasBase && (
              <Button size={ControlSize.Small} iconStart={<Unlink aria-hidden />} onClick={detach}>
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
