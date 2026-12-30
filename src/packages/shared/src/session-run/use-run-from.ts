import { LocalDateTime } from '@js-joda/core';
import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchQuery, graphql, useRelayEnvironment } from 'react-relay';
import { useNavigate } from 'react-router';

import type { RunTarget } from '../articles/run-target';
import { useErrorToast } from '../feedback/use-error-toast';
import { sessionRunPath } from '../routing/app-path';
import { openSessions } from '../sessions/group-sessions';
import { useCreateSessionMutation } from '../sessions/use-create-session-mutation';
import { useNextSessionTitle } from '../sessions/use-next-session-title';
import type { useRunFromQuery } from './__generated__/useRunFromQuery.graphql';
import { loadSessionPath, stepInputsOf } from './load-session-path';
import { visitOneOf } from './session-path';
import { useChangeSessionPathMutation } from './use-change-session-path-mutation';

const query = graphql`
  query useRunFromQuery($id: ID!) {
    campaign(id: $id) {
      sessions {
        id
        title
        status
        date
      }
    }
  }
`;

type Sessions = NonNullable<useRunFromQuery['response']['campaign']>['sessions'];

export function useRunFrom(campaignId: string, target: RunTarget) {
  const environment = useRelayEnvironment();
  const navigate = useNavigate();
  const showError = useErrorToast();
  const nextTitle = useNextSessionTitle();
  const { execute: createSession } = useCreateSessionMutation();
  const { execute: changePath } = useChangeSessionPathMutation();
  const [choices, setChoices] = useState<Sessions>([]);
  const [isChoosing, setIsChoosing] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const isRunning = useRef(false);
  const isShown = useRef(false);

  useEffect(() => {
    isShown.current = true;
    return () => {
      isShown.current = false;
    };
  }, []);

  const loadSessions = useCallback(
    async () =>
      (await fetchQuery<useRunFromQuery>(environment, query, { id: campaignId }).toPromise())?.campaign?.sessions ?? [],
    [campaignId, environment],
  );

  const once = useCallback(
    async (action: () => Promise<string | null>) => {
      if (isRunning.current) {
        return;
      }

      const release = () => {
        isRunning.current = false;
        setIsProcessing(false);
      };
      isRunning.current = true;
      setIsProcessing(true);
      try {
        const sessionId = await action();
        if (!sessionId) {
          release();
        } else if (isShown.current) {
          // Stays busy until the next page is there, so that a second click does not start another session
          void navigate(sessionRunPath(campaignId, sessionId));
        }
      } catch (error) {
        release();
        showError(error);
      }
    },
    [campaignId, navigate, showError],
  );

  const enter = useCallback(
    async (id: string) => {
      const { start, path } = await loadSessionPath(environment, id);
      const next = visitOneOf(path, start, target);
      if (next !== path) {
        await changePath({ input: { id, steps: stepInputsOf(next) } });
      }

      return id;
    },
    [changePath, environment, target],
  );

  const create = useCallback(
    async (sessions: Sessions) => {
      const { createSession: created } = await createSession({
        input: { campaignId, title: nextTitle(sessions), date: null, startSceneId: target.scene.id },
      });

      return created.session!.id;
    },
    [campaignId, createSession, nextTitle, target],
  );

  const start = useCallback(
    () =>
      once(async () => {
        const sessions = await loadSessions();
        const open = openSessions(sessions, LocalDateTime.now());

        if (open.length > 1) {
          setChoices(open);
          setIsChoosing(true);
          return null;
        }

        return open[0] ? enter(open[0].id) : create(sessions);
      }),
    [create, enter, loadSessions, once],
  );

  return {
    start,
    choices,
    isChoosing,
    stopChoosing: () => setIsChoosing(false),
    runIn: (sessionId: string) => once(() => enter(sessionId)),
    runInNew: () => once(async () => create(await loadSessions())),
    isProcessing,
  };
}
