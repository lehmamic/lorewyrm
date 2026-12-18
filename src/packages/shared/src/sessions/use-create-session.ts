import { LocalDateTime } from '@js-joda/core';
import { useLingui } from '@lingui/react/macro';
import { useCallback } from 'react';
import { fetchQuery, graphql, useRelayEnvironment } from 'react-relay';
import { useNavigate } from 'react-router';

import { parseLocalDateTime, serializeLocalDateTime } from '../relay/scalars';
import { campaignSessionsPath } from '../routing/app-path';
import type { useCreateSessionQuery } from './__generated__/useCreateSessionQuery.graphql';
import { nextSessionNumber } from './next-session-title';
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

export function useCreateSession(campaignId: string) {
  const { t } = useLingui();
  const navigate = useNavigate();
  const environment = useRelayEnvironment();
  const { execute, isProcessing } = useCreateSessionMutation();

  const load = useCallback(async () => {
    const after = serializeLocalDateTime(LocalDateTime.now().withSecond(0).withNano(0));
    const data = await fetchQuery<useCreateSessionQuery>(environment, query, { id: campaignId, after }).toPromise();

    return data?.campaign;
  }, [campaignId, environment]);

  const createWith = useCallback(
    async (titles: readonly string[], date: LocalDateTime | null) => {
      const titleOf = (number: number) => t`Session ${number}`;
      const response = await execute({
        input: {
          campaignId,
          title: titleOf(nextSessionNumber(titles, titleOf)),
          date: date && serializeLocalDateTime(date),
        },
      });
      await navigate(campaignSessionsPath(campaignId, response.createSession.session!.id));
    },
    [campaignId, execute, navigate, t],
  );

  const create = useCallback(
    async (date: LocalDateTime | null) => {
      const campaign = await load();
      await createWith(campaign?.sessions.map(({ title }) => title) ?? [], date);
    },
    [createWith, load],
  );

  const createOnNextFreeDate = useCallback(async () => {
    const campaign = await load();
    const next = campaign?.freeSessionDates[0];
    await createWith(campaign?.sessions.map(({ title }) => title) ?? [], next ? parseLocalDateTime(next) : null);
  }, [createWith, load]);

  return { create, createOnNextFreeDate, isProcessing };
}
