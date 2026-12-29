import { LocalDate } from '@js-joda/core';
import { useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router';

import { usePlatform } from '../platform/platform-context';
import { type PlayedFilter, playedParameter } from '../played/played-filter';
import { campaignSessionsPath } from '../routing/app-path';
import { UrlHistory, type UrlParameter, type UrlSchema, urlSearchOf, useUrlState } from '../routing/url-state';

export const SessionsView = {
  List: 'list' as SessionsView,
  Calendar: 'calendar' as SessionsView,
};
export type SessionsView = 'list' | 'calendar';

const storageKey = 'dm-tool-sessions-view';

const viewOf = (text: string | null) => Object.values(SessionsView).find((view) => view === text) ?? null;

const viewParameter: UrlParameter<SessionsView | null> = {
  read: (params) => viewOf(params.get('view')),
  write: (params, view) => (view ? params.set('view', view) : params.delete('view')),
};

function monthOf(text: string | null): LocalDate | null {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(text ?? '')) {
    return null;
  }

  return LocalDate.parse(`${text}-01`);
}

const monthParameter: UrlParameter<LocalDate | null> = {
  read: (params) => monthOf(params.get('month')),
  write: (params, month) => (month ? params.set('month', month.toString().slice(0, 7)) : params.delete('month')),
};

type SessionsUrl = { played: PlayedFilter; view: SessionsView | null; month: LocalDate | null };

const sessionsSchema: UrlSchema<SessionsUrl> = {
  played: playedParameter,
  view: viewParameter,
  month: monthParameter,
};

export function useSessionsSearch(): string {
  const [state] = useUrlState(sessionsSchema);

  return urlSearchOf(sessionsSchema, state);
}

export function useSessionsView(campaignId: string) {
  const [state, change] = useUrlState(sessionsSchema);
  const navigate = useNavigate();
  const { storage } = usePlatform();
  const remembered = viewOf(storage.get(storageKey));
  const view = state.view ?? remembered ?? SessionsView.List;
  const needsView = state.view === null && remembered === SessionsView.Calendar;

  useEffect(() => {
    if (needsView) {
      change({ view: SessionsView.Calendar }, { history: UrlHistory.Replace });
    }
  }, [needsView, change]);

  const chooseView = useCallback(
    (next: SessionsView, openSessionPath?: string) => {
      if (state.view === null) {
        // Otherwise going back lands on an address that follows the new choice.
        change({ view }, { history: UrlHistory.Replace });
      }

      storage.set(storageKey, next);

      if (next === SessionsView.List) {
        change({ view: next, month: null });
      } else if (openSessionPath) {
        void navigate(openSessionPath);
      } else {
        change({ view: next });
      }
    },
    [change, navigate, state.view, storage, view],
  );
  const month = state.month ?? LocalDate.now().withDayOfMonth(1);

  const calendarPathOf = (days: readonly LocalDate[]) => {
    const [first] = days;
    const isShown = !first || days.some((day) => day.withDayOfMonth(1).equals(month));

    return campaignSessionsPath(
      campaignId,
      undefined,
      urlSearchOf(sessionsSchema, { ...state, view: SessionsView.Calendar, month: isShown ? state.month : first }),
    );
  };
  const showMonth = useCallback((month: LocalDate) => change({ month }, { history: UrlHistory.Replace }), [change]);

  return {
    view,
    month,
    search: urlSearchOf(sessionsSchema, { ...state, view: needsView ? SessionsView.Calendar : state.view }),
    calendarPathOf,
    chooseView,
    showMonth,
  };
}
