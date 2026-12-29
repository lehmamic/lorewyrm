import type { LocalDateTime } from '@js-joda/core';
import { useLingui } from '@lingui/react/macro';
import { type FormEvent, useState } from 'react';
import { graphql } from 'react-relay';
import { useNavigate } from 'react-router';

import { Button, ControlSize, Field, Heading, Input } from '@lorewyrm/design-system';

import { useAnnounceUnsavedInput } from '../app-steering/unsaved-input-context';
import { useErrorToast } from '../feedback/use-error-toast';
import { NewEntryActions } from '../new-entry/new-entry-actions';
import { useOpenCreatedEntry } from '../new-entry/new-entry-form';
import { NewEntryFacts, NewEntryFields, NewEntryRoot } from '../new-entry/new-entry-form.styled';
import { newEntrySchema, withoutDate } from '../new-entry/new-entry-url';
import { usePlayedFilter } from '../played/use-played-filter';
import { parseLocalDateTime, serializeLocalDateTime } from '../relay/scalars';
import { useFreshQuery } from '../relay/use-fresh-query';
import { campaignSessionsPath } from '../routing/app-path';
import { useUrlState } from '../routing/url-state';
import { maxTitleLength } from '../titles/editable-title';
import { nextTitleNumber } from '../titles/next-title-number';
import type { newSessionQuery } from './__generated__/newSessionQuery.graphql';
import { GuestWorldSelect, type WorldOption } from './guest-world-field';
import { SessionDatePicker } from './session-date-picker';
import { DetailActions, DetailColumns, DetailPreparation } from './session-detail.styled';
import { type PrepTask, PrepTasksFields, withPendingTask } from './session-prep-tasks';
import { type PlannedScenes, type SceneOption, SessionScenesFields } from './session-scenes';
import { useCreateSessionMutation } from './use-create-session-mutation';

type NewSessionProps = {
  campaignId: string;
  now: LocalDateTime;
  scenes: readonly SceneOption[];
  worlds: readonly WorldOption[];
  homeWorldName: string;
  onChanged: () => void;
};

type SessionDraft = {
  title: string;
  date: LocalDateTime | null;
  scenes: PlannedScenes;
  prepTasks: readonly PrepTask[];
  pendingTask: string;
  guestWorldId: string | null;
};

function requestedDate(date: string | null): LocalDateTime | null | undefined {
  if (date === withoutDate) {
    return null;
  }
  try {
    return date ? parseLocalDateTime(date) : undefined;
  } catch {
    return undefined;
  }
}

export function NewSession({ campaignId, now, scenes, worlds, homeWorldName, onChanged }: NewSessionProps) {
  const { t } = useLingui();
  const navigate = useNavigate();
  const showError = useErrorToast();
  const openCreated = useOpenCreatedEntry();
  const { search } = usePlayedFilter();
  const { execute, isProcessing } = useCreateSessionMutation();
  const [start] = useUrlState(newEntrySchema);
  const { campaign } = useFreshQuery<newSessionQuery>(
    graphql`
      query newSessionQuery($id: ID!, $after: LocalDateTime!) {
        campaign(id: $id) {
          freeSessionDates(after: $after, first: 1)
          sessions {
            id
            title
          }
        }
      }
    `,
    { id: campaignId, after: serializeLocalDateTime(now) },
  );
  const [initial] = useState((): SessionDraft => {
    const titleOf = (number: number) => t`Session ${number}`;
    const titles = campaign?.sessions.map(({ title }) => title) ?? [];
    const nextFree = campaign?.freeSessionDates[0];
    const date = requestedDate(start.date);

    return {
      title: titleOf(nextTitleNumber(titles, titleOf)),
      date: date === undefined ? (nextFree ? parseLocalDateTime(nextFree) : null) : date,
      scenes: { startId: null, expectedIds: [] },
      prepTasks: [],
      pendingTask: '',
      guestWorldId: null,
    };
  });
  const [draft, setDraft] = useState(initial);
  const set = (patch: Partial<SessionDraft>) => setDraft((current) => ({ ...current, ...patch }));
  const heading = t`New session`;

  useAnnounceUnsavedInput(JSON.stringify(draft) !== JSON.stringify(initial));

  const create = async (event: FormEvent) => {
    event.preventDefault();

    try {
      const response = await execute({
        input: {
          campaignId,
          title: draft.title,
          date: draft.date && serializeLocalDateTime(draft.date),
          startSceneId: draft.scenes.startId,
          expectedSceneIds: draft.scenes.expectedIds,
          prepTasks: withPendingTask(draft.prepTasks, draft.pendingTask),
          guestWorldId: draft.guestWorldId,
        },
      });
      onChanged();
      openCreated(campaignSessionsPath(campaignId, response.createSession.session!.id, search));
    } catch (error) {
      showError(error);
    }
  };

  return (
    <NewEntryRoot>
      <Heading level={2}>{heading}</Heading>
      <NewEntryFields aria-label={heading} onSubmit={(event) => void create(event)}>
        <NewEntryFacts>
          <Field label={t`Title`} required>
            <Input
              value={draft.title}
              onChange={(event) => set({ title: event.target.value })}
              maxLength={maxTitleLength}
              required
              autoFocus
            />
          </Field>
          <Field label={t`Date`} description={t`You can also set it later or let the players vote.`}>
            <DetailActions>
              <SessionDatePicker label={t`Date of the session`} value={draft.date} onChange={(date) => set({ date })} />
              {draft.date && (
                <Button size={ControlSize.Small} onClick={() => set({ date: null })}>
                  {t`Remove date`}
                </Button>
              )}
            </DetailActions>
          </Field>
        </NewEntryFacts>
        <DetailColumns>
          <SessionScenesFields
            campaignId={campaignId}
            scenes={scenes}
            value={draft.scenes}
            change={(update) => setDraft((current) => ({ ...current, scenes: update(current.scenes) }))}
          />
          <DetailPreparation>
            <PrepTasksFields
              tasks={draft.prepTasks}
              change={(update) => setDraft((current) => ({ ...current, prepTasks: update(current.prepTasks) }))}
              text={draft.pendingTask}
              onTextChange={(pendingTask) => set({ pendingTask })}
            />
            <GuestWorldSelect
              homeWorldName={homeWorldName}
              worlds={worlds}
              worldId={draft.guestWorldId}
              onChange={(guestWorldId) => set({ guestWorldId })}
            />
          </DetailPreparation>
        </DetailColumns>
        <NewEntryActions
          isProcessing={isProcessing}
          onCancel={() => void navigate(campaignSessionsPath(campaignId, undefined, search))}
        />
      </NewEntryFields>
    </NewEntryRoot>
  );
}
