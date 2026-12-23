import { render, screen } from '@testing-library/react';
import { RelayEnvironmentProvider } from 'react-relay';
import { describe, expect, it } from 'vitest';

import { createRelayEnvironment } from '../relay/create-relay-environment';
import { createFixtureApi } from '../test/api-fixtures';
import { entryFixture } from '../test/compendium-fixtures';
import { Providers } from '../test/render-app';
import { useEntryNames } from './use-entry-names';
import { useLoadedEntryNames } from './use-loaded-entry-names';

const lantern = entryFixture({ id: 'demo:item:lantern', replacedIds: ['demo:item:lamp'], name: 'Lantern' });

function Names() {
  const names = useEntryNames(['demo:item:lamp'], 'campaign-1');
  const loaded = useLoadedEntryNames(['demo:item:lamp'], 'campaign-1').names;

  return (
    <p>
      {names.get('demo:item:lamp')?.name} / {loaded.get('demo:item:lamp')?.name}
    </p>
  );
}

describe('entry names', () => {
  it('names an entry that is still referred to by a former id', async () => {
    const environment = createRelayEnvironment(createFixtureApi({ compendium: [lantern] }));

    render(
      <Providers>
        <RelayEnvironmentProvider environment={environment}>
          <Names />
        </RelayEnvironmentProvider>
      </Providers>,
    );

    expect(await screen.findByText('Lantern / Lantern')).toBeInTheDocument();
  });
});
