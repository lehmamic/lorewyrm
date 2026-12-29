import { useLingui } from '@lingui/react/macro';
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { graphql } from 'react-relay';

import { Button, ButtonVariant, Field, Select, Spinner } from '@lorewyrm/design-system';

import { useAnnounceUnsavedInput } from '../app-steering/unsaved-input-context';
import { useErrorToast } from '../feedback/use-error-toast';
import { MarkdownInput } from '../markdown/markdown-input';
import { QueryBoundary } from '../relay/query-boundary';
import { useRevisitedQuery } from '../relay/use-revisited-query';
import { SessionStatus } from '../sessions/session-status';
import type { sessionLogEditorQuery } from './__generated__/sessionLogEditorQuery.graphql';
import { playerLogKinds, SessionLogKind } from './session-log-kind';
import { LogEditorActions, LogEditorChoices, LogEditorForm } from './session-logs.styled';
import { useSessionLogLabels } from './use-session-log-labels';

const noCharacter = 'none';

export type SessionLogDraft = {
  kind: SessionLogKind;
  character: { id: string; name: string } | null;
  text: string;
  secret: string;
};

type SessionLogEditorProps = {
  label: string;
  campaignId: string;
  sessionStatus: string;
  initialDraft: SessionLogDraft;
  isReleased: boolean;
  isSecretReleased: boolean;
  isProcessing: boolean;
  submitLabel: string;
  onSave: (draft: SessionLogDraft) => Promise<string>;
  onSaved: (id: string) => void;
  onCancel: () => void;
};

type CharacterSelectProps = {
  options: NonNullable<SessionLogDraft['character']>[];
  description?: ReactNode;
  value: SessionLogDraft['character'];
  onChange: (character: SessionLogDraft['character']) => void;
};

type CharacterFieldProps = Omit<CharacterSelectProps, 'options' | 'description'> & { campaignId: string };

function CharacterSelect({ options, description, value, onChange }: CharacterSelectProps) {
  const { t } = useLingui();
  const characters = value && !options.some(({ id }) => id === value.id) ? [...options, value] : options;

  return (
    <Field label={t`Character`} description={description}>
      <Select
        options={[
          { value: noCharacter, label: t`No character` },
          ...characters.map(({ id, name }) => ({ value: id, label: name })),
        ]}
        value={value?.id ?? noCharacter}
        onValueChange={(id) => onChange(characters.find((character) => character.id === id) ?? null)}
      />
    </Field>
  );
}

function LoadedCharacterSelect({ campaignId, request, ...props }: CharacterFieldProps & { request: string }) {
  const { campaign } = useRevisitedQuery<sessionLogEditorQuery>(
    graphql`
      query sessionLogEditorQuery($id: ID!) {
        campaign(id: $id) {
          characters {
            id
            name
            viewerIsOwner
          }
        }
      }
    `,
    { id: campaignId },
    { fetchKey: request },
  );
  const own = (campaign?.characters ?? []).flatMap(({ id, name, viewerIsOwner }) =>
    viewerIsOwner && name ? [{ id, name }] : [],
  );

  return <CharacterSelect options={own} {...props} />;
}

function CharacterField(props: CharacterFieldProps) {
  const { t } = useLingui();
  const [request] = useState(() => crypto.randomUUID());

  return (
    <QueryBoundary
      fallback={<Spinner label={t`Loading`} />}
      errorFallback={
        <CharacterSelect
          options={[]}
          description={t`Your characters could not be loaded. You can still save the entry.`}
          value={props.value}
          onChange={props.onChange}
        />
      }
    >
      <LoadedCharacterSelect {...props} request={request} />
    </QueryBoundary>
  );
}

export function SessionLogEditor({
  label,
  campaignId,
  sessionStatus,
  initialDraft,
  isReleased,
  isSecretReleased,
  isProcessing,
  submitLabel,
  onSave,
  onSaved,
  onCancel,
}: SessionLogEditorProps) {
  const { t } = useLingui();
  const { kindLabel } = useSessionLogLabels();
  const showError = useErrorToast();
  const form = useRef<HTMLFormElement>(null);
  const [saved] = useState(initialDraft);
  const [draft, setDraft] = useState(saved);
  const isGameMasterLog = draft.kind === SessionLogKind.GameMaster;
  const isPlayed = sessionStatus === SessionStatus.Played;
  const isEmpty = !draft.text.trim() && !draft.secret.trim();
  const set = (patch: Partial<SessionLogDraft>) => setDraft((current) => ({ ...current, ...patch }));

  useAnnounceUnsavedInput(JSON.stringify(draft) !== JSON.stringify(saved));

  useEffect(() => form.current?.focus(), []);

  const save = async (event: FormEvent) => {
    event.preventDefault();

    try {
      const id = await onSave(draft);
      if (form.current) {
        onSaved(id);
      }
    } catch (error) {
      showError(error);
    }
  };

  return (
    <LogEditorForm ref={form} tabIndex={-1} onSubmit={(event) => void save(event)} aria-label={label}>
      {!isGameMasterLog && (
        <LogEditorChoices>
          <Field label={t`Kind`}>
            <Select
              options={playerLogKinds.map((kind) => ({ value: kind, label: kindLabel(kind) }))}
              value={draft.kind}
              onValueChange={(kind) =>
                set({
                  kind: kind as SessionLogKind,
                  character: kind === SessionLogKind.Diary ? draft.character : null,
                })
              }
            />
          </Field>
          {draft.kind === SessionLogKind.Diary && (
            <CharacterField
              campaignId={campaignId}
              value={draft.character}
              onChange={(character) => set({ character })}
            />
          )}
        </LogEditorChoices>
      )}
      <Field
        label={t`Text`}
        description={
          isGameMasterLog
            ? isPlayed
              ? t`Players read this as soon as you save.`
              : t`Players read this once the session is marked as played.`
            : isReleased
              ? t`The group reads your changes as soon as you save.`
              : t`Nobody else reads an entry until you show it to the group.`
        }
      >
        <MarkdownInput value={draft.text} onChange={(text) => set({ text })} minRows={8} />
      </Field>
      {isGameMasterLog && (
        <Field
          label={t`Secret part`}
          description={
            isSecretReleased
              ? t`You have released this part. Players read your changes too.`
              : t`Hidden from players until you release it. Other game masters read it.`
          }
        >
          <MarkdownInput value={draft.secret} onChange={(secret) => set({ secret })} minRows={6} />
        </Field>
      )}
      <LogEditorActions>
        <Button type="submit" variant={ButtonVariant.Primary} disabled={isProcessing || isEmpty}>
          {submitLabel}
        </Button>
        <Button type="button" variant={ButtonVariant.Ghost} disabled={isProcessing} onClick={onCancel}>
          {t`Cancel`}
        </Button>
      </LogEditorActions>
    </LogEditorForm>
  );
}
