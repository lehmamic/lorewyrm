import type { LocalDateTime } from '@js-joda/core';
import { useLingui } from '@lingui/react/macro';
import { useCallback, useRef, useState } from 'react';
import { fetchQuery, graphql, useRelayEnvironment } from 'react-relay';
import { useNavigate } from 'react-router';

import { parseLocalDateTime, serializeLocalDateTime } from '../relay/scalars';
import { campaignSessionsPath } from '../routing/app-path';
import { nextTitleNumber } from '../titles/next-title-number';
import type { useCreateSessionQuery } from './__generated__/useCreateSessionQuery.graphql';
import { currentMinute } from './current-minute';
import { useCreateSessionMutation } from './use-create-session-mutation';

const query = graphql`
  query useCreateSessionQuery($id: ID!, $after: LocalDateTime!) {
    campaign(id: $id) {
      freeSessionDates(after: $after, first: 1)
      sessions {
        id
        title
      }
    }
  }
`;

export function useCreateSession(campaignId: string, search?: string) {
  const { t } = useLingui();
  const navigate = useNavigate();
  const environment = useRelayEnvironment();
  const { execute } = useCreateSessionMutation();
  const isRunning = useRef(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const runOnce = useCallback(async (task: () => Promise<void>) => {
    if (isRunning.current) {
      return;
    }

    isRunning.current = true;
    setIsProcessing(true);

    try {
      await task();
    } finally {
      isRunning.current = false;
      setIsProcessing(false);
    }
  }, []);

  const load = useCallback(async () => {
    const after = serializeLocalDateTime(currentMinute());
    const data = await fetchQuery<useCreateSessionQuery>(environment, query, { id: campaignId, after }).toPromise();

    return data?.campaign;
  }, [campaignId, environment]);

  const createWith = useCallback(
    async (titles: readonly string[], date: LocalDateTime | null) => {
      const titleOf = (number: number) => t`Session ${number}`;
      const response = await execute({
        input: {
          campaignId,
          title: titleOf(nextTitleNumber(titles, titleOf)),
          date: date && serializeLocalDateTime(date),
        },
      });
      await navigate(campaignSessionsPath(campaignId, response.createSession.session!.id, search));
    },
    [campaignId, execute, navigate, search, t],
  );

  const create = useCallback(
    (date: LocalDateTime | null) =>
      runOnce(async () => {
        const campaign = await load();
        await createWith(campaign?.sessions.map(({ title }) => title) ?? [], date);
      }),
    [createWith, load, runOnce],
  );

  const createOnNextFreeDate = useCallback(
    () =>
      runOnce(async () => {
        const campaign = await load();
        const next = campaign?.freeSessionDates[0];
        await createWith(campaign?.sessions.map(({ title }) => title) ?? [], next ? parseLocalDateTime(next) : null);
      }),
    [createWith, load, runOnce],
  );

  return { create, createOnNextFreeDate, isProcessing };
}
