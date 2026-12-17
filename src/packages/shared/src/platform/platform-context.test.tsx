import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { createTestPlatform } from '../test/test-platform';
import { PlatformProvider, usePlatform } from './platform-context';

function StoredValue() {
  const { storage } = usePlatform();

  return <p>{storage.get('key') ?? 'none'}</p>;
}

describe('PlatformProvider', () => {
  it('gives the components the platform of the app', () => {
    const platform = createTestPlatform();
    platform.storage.set('key', 'stored');

    render(
      <PlatformProvider platform={platform}>
        <StoredValue />
      </PlatformProvider>,
    );

    expect(screen.getByText('stored')).toBeInTheDocument();
  });

  it('fails without a provider', () => {
    expect(() => render(<StoredValue />)).toThrow('usePlatform needs a PlatformProvider.');
  });
});
