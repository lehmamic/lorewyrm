import { useCallback, useEffect, useMemo, useState } from 'react';

import type { StatblockData, StatblockView } from '@lorewyrm/plugin-api';

import type { EntryScore } from '../compendium/entry-score';
import { useLocale } from '../i18n/locale-provider';
import { type Measures, useMeasures } from '../measures/use-measures';
import { PluginError } from '../rule-engine/plugin-error';
import { PluginErrorKind } from '../rule-engine/plugin-error-kind';
import { usePluginHost } from '../rule-engine/plugin-host-context';
import { useRuleEntries } from '../rule-engine/rule-entries/rule-entries-context';
import { StatblockFailure } from './statblock-failure';

type LoadedView = { view: StatblockView | null; failure: StatblockFailure | null };

export type StatblockViewState = LoadedView & { retry: () => void };

const loading: LoadedView = { view: null, failure: null };

function failureOf(error: unknown): StatblockFailure {
  return error instanceof PluginError && error.kind === PluginErrorKind.MissingEntry
    ? StatblockFailure.Loading
    : StatblockFailure.Rules;
}

export function abilitiesOf({ scores }: StatblockView): EntryScore[] {
  return scores.map(({ id, label, score, modifier, save }) => ({
    key: id,
    label,
    score,
    modifier: modifier ?? null,
    save: save ?? null,
  }));
}

function withMeasures(view: StatblockView, text: Measures['text']): StatblockView {
  return {
    ...view,
    ...(view.subtitle ? { subtitle: text(view.subtitle) } : {}),
    facts: view.facts.map(({ label, value }) => ({ label, value: text(value) })),
    sections: view.sections.map((section) => ({ ...section, text: text(section.text) })),
  };
}

export function useStatblockView(pluginId: string, data: StatblockData | null): StatblockViewState {
  const host = usePluginHost();
  const { locale } = useLocale();
  const { text } = useMeasures();
  const entries = useRuleEntries() ?? undefined;
  const [state, setState] = useState(loading);
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => {
    setState(loading);
    setAttempt((current) => current + 1);
  }, []);

  useEffect(() => {
    if (!data) {
      return undefined;
    }
    let active = true;
    host.describeStatblock(pluginId, { data }, { locale, entries }).then(
      (view) => active && setState({ view, failure: null }),
      (error: unknown) => active && setState({ view: null, failure: failureOf(error) }),
    );
    return () => {
      active = false;
    };
  }, [attempt, data, entries, host, locale, pluginId]);

  return useMemo(() => ({ ...state, view: state.view && withMeasures(state.view, text), retry }), [retry, state, text]);
}
