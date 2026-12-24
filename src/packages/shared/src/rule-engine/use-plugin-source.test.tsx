import { render, screen } from '@testing-library/react';
import { Suspense } from 'react';
import { RelayEnvironmentProvider } from 'react-relay';
import { expect, it } from 'vitest';

import { createRelayEnvironment } from '../relay/create-relay-environment';
import { createFixtureApi } from '../test/api-fixtures';
import { usePluginSource } from './use-plugin-source';

function PluginSource() {
  return usePluginSource(null) === null ? 'No plugin' : 'Plugin';
}

it('does not suspend without a plugin', () => {
  render(
    <RelayEnvironmentProvider environment={createRelayEnvironment(createFixtureApi())}>
      <Suspense fallback="Loading">
        <PluginSource />
      </Suspense>
    </RelayEnvironmentProvider>,
  );

  expect(screen.getByText('No plugin')).toBeInTheDocument();
});
