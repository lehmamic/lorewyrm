import { describe, expect, it } from 'vitest';

import { hostScripts } from './host/index.ts';
import { supportedApiVersions } from './index.ts';

describe('supportedApiVersions', () => {
  it('are the versions of the shims', () => {
    const versions = hostScripts.shims.map((shim) => /apiVersion: '([^']+)'/.exec(shim)?.[1]);

    expect([...supportedApiVersions].sort()).toEqual(versions.sort());
  });
});
