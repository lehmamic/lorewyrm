import { useEffect, useMemo, useState } from 'react';

import type { StatblockData, StatblockView } from '@lorewyrm/plugin-api';

import type { MonsterAbility } from '../compendium/parse-monster-data';
import { useLocale } from '../i18n/locale-provider';
import { type Measures, useMeasures } from '../measures/use-measures';
import { usePluginHost } from '../rule-engine/plugin-host-context';

export type StatblockViewState = { view: StatblockView | null; hasFailed: boolean };

export function abilitiesOf({ scores }: StatblockView): MonsterAbility[] {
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

export function useStatblockView(pluginId: string, data: StatblockData): StatblockViewState {
  const host = usePluginHost();
  const { locale } = useLocale();
  const { text } = useMeasures();
  const [state, setState] = useState<StatblockViewState>({ view: null, hasFailed: false });

  useEffect(() => {
    let active = true;
    host.describeStatblock(pluginId, { data }, { locale }).then(
      (view) => active && setState({ view, hasFailed: false }),
      () => active && setState({ view: null, hasFailed: true }),
    );
    return () => {
      active = false;
    };
  }, [data, host, locale, pluginId]);

  return useMemo(() => ({ ...state, view: state.view && withMeasures(state.view, text) }), [state, text]);
}
