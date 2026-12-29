import { useLingui } from '@lingui/react/macro';
import type { ReactNode } from 'react';
import { useRelayEnvironment } from 'react-relay';

import { Spinner } from '@lorewyrm/design-system';

import { QueryBoundary } from '../relay/query-boundary';
import { RulesLoadError } from './rules-load-error';
import { forgetPluginSource, type PluginVersion } from './use-plugin-source';

type RulesRequestBoundaryProps = {
  plugin: PluginVersion | null | undefined;
  placeholder?: ReactNode;
  withoutRules?: ReactNode;
  children: ReactNode;
};

export function RulesRequestBoundary({ plugin, placeholder, withoutRules, children }: RulesRequestBoundaryProps) {
  const { t } = useLingui();
  const environment = useRelayEnvironment();

  const retry = (reset: () => void) => {
    if (plugin) {
      forgetPluginSource(environment, plugin);
    }
    reset();
  };

  return (
    <QueryBoundary
      fallback={
        <>
          <Spinner label={t`Loading the rule system`} />
          {placeholder}
        </>
      }
      errorFallback={(reset) => (
        <>
          <RulesLoadError onRetry={() => retry(reset)} />
          {placeholder}
          {withoutRules}
        </>
      )}
    >
      {children}
    </QueryBoundary>
  );
}
