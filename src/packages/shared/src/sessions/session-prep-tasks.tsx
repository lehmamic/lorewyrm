import { useLingui } from '@lingui/react/macro';
import { Plus, Trash2 } from 'lucide-react';
import { type FormEvent, useCallback, useMemo, useState } from 'react';
import { fetchQuery, graphql, useFragment, useRelayEnvironment } from 'react-relay';

import { Button, Checkbox, ControlSize, Heading, HeadingSize, IconButton, Input } from '@lorewyrm/design-system';

import { useAnnounceUnsavedInput } from '../app-steering/unsaved-input-context';
import { useUndoToast } from '../feedback/use-undo-toast';
import { useQueuedValue } from '../relay/use-queued-value';
import type { sessionPrepTasks_session$key } from './__generated__/sessionPrepTasks_session.graphql';
import type { sessionPrepTasksQuery } from './__generated__/sessionPrepTasksQuery.graphql';
import { PlanForm, PlanHint, PlanList, PlanRow, PlanRowText, PlanSection } from './session-plan.styled';
import { useChangeSessionPrepTasksMutation } from './use-change-session-prep-tasks-mutation';

const maxTextLength = 300;

type PrepTask = { id: string | null; text: string; isDone: boolean };

type SavedPlan = { readonly prepTasks: readonly { taskId: string; text: string; isDone: boolean }[] };

const query = graphql`
  query sessionPrepTasksQuery($id: ID!) {
    node(id: $id) {
      ... on Session {
        plan {
          prepTasks {
            taskId
            text
            isDone
          }
        }
      }
    }
  }
`;

const prepTasksOf = (plan: SavedPlan | null | undefined): readonly PrepTask[] =>
  plan?.prepTasks.map(({ taskId, text, isDone }) => ({ id: taskId, text, isDone })) ?? [];

export function SessionPrepTasks({ session: sessionRef }: { session: sessionPrepTasks_session$key }) {
  const { t } = useLingui();
  const showUndo = useUndoToast();
  const environment = useRelayEnvironment();
  const { execute } = useChangeSessionPrepTasksMutation();
  const [text, setText] = useState('');
  useAnnounceUnsavedInput(text.trim() !== '');
  const { id, plan } = useFragment(
    graphql`
      fragment sessionPrepTasks_session on Session {
        id
        plan {
          prepTasks {
            taskId
            text
            isDone
          }
        }
      }
    `,
    sessionRef,
  );
  const saved = useMemo(() => prepTasksOf(plan), [plan]);
  const save = useCallback((tasks: readonly PrepTask[]) => execute({ input: { id, tasks } }), [execute, id]);
  const load = useCallback(
    async () =>
      prepTasksOf((await fetchQuery<sessionPrepTasksQuery>(environment, query, { id }).toPromise())?.node?.plan),
    [environment, id],
  );
  const { value: tasks, change } = useQueuedValue(saved, save, load);

  const add = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = text.trim();

    if (trimmed) {
      change((current) => [...current, { id: null, text: trimmed, isDone: false }]);
      setText('');
    }
  };

  const remove = (task: PrepTask, index: number) => {
    change((current) => current.filter((_, position) => position !== index));
    showUndo({
      title: t`Removed ${task.text}`,
      onUndo: () => change((current) => [...current.slice(0, index), task, ...current.slice(index)]),
    });
  };

  return (
    <PlanSection aria-labelledby="prep-heading">
      <Heading level={3} size={HeadingSize.Small} id="prep-heading">
        {t`Preparation`}
      </Heading>
      {tasks.length === 0 ? (
        <PlanHint>{t`Note what you want to prepare before the session.`}</PlanHint>
      ) : (
        <PlanList aria-label={t`Preparation tasks`}>
          {tasks.map((task, index) => (
            <li key={task.id ?? `new-${index}`}>
              <PlanRow>
                <PlanRowText>
                  <Checkbox
                    label={task.text}
                    checked={task.isDone}
                    onCheckedChange={(checked) =>
                      change((current) =>
                        current.map((candidate, position) =>
                          position === index ? { ...candidate, isDone: checked === true } : candidate,
                        ),
                      )
                    }
                  />
                </PlanRowText>
                <IconButton
                  label={t`Remove ${task.text}`}
                  icon={<Trash2 aria-hidden />}
                  size={ControlSize.Small}
                  onClick={() => remove(task, index)}
                />
              </PlanRow>
            </li>
          ))}
        </PlanList>
      )}
      <PlanForm onSubmit={add}>
        <Input
          aria-label={t`New task`}
          placeholder={t`Print the maps`}
          maxLength={maxTextLength}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <Button type="submit" iconStart={<Plus aria-hidden />} disabled={!text.trim()}>
          {t`Add task`}
        </Button>
      </PlanForm>
    </PlanSection>
  );
}
