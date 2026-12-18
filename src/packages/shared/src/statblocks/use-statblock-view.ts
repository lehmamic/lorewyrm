import { useEffect, useState } from 'react';

import type { StatblockData, StatblockView } from '@dm-tool/system-api';

import { useLocale } from '../i18n/locale-provider';
import { usePluginHost } from '../rule-engine/plugin-host-context';

export type StatblockViewState = { view: StatblockView | null; hasFailed: boolean };

export function useStatblockView(pluginId: string, data: StatblockData): StatblockViewState {
  const host = usePluginHost();
  const { locale } = useLocale();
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

  return state;
}
