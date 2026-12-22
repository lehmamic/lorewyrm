import { describe, expect, it } from 'vitest';

import type { StudioApi } from '../../../preload/studio-api';
import { createStudioPlatform } from './create-studio-platform';

describe('createStudioPlatform', () => {
  it('offers no download of the app that is already running', () => {
    expect(createStudioPlatform({} as StudioApi).studioDownloadUrl).toBeNull();
  });
});
