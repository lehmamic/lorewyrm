import { describe, expect, it } from 'vitest';

import { fitWithin, prepareImage, toBase64 } from './prepare-image';

describe('prepareImage', () => {
  it('scales the longest edge down to 1600 px and keeps small images', () => {
    expect(fitWithin(4000, 2000)).toEqual({ width: 1600, height: 800 });
    expect(fitWithin(1200, 3000)).toEqual({ width: 640, height: 1600 });
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
  });

  it('encodes bytes as base64', async () => {
    expect(await toBase64(new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])]))).toBe('iVBORw==');
  });

  it('rejects unsupported files', async () => {
    await expect(prepareImage(new File(['x'], 'a.gif', { type: 'image/gif' }))).rejects.toThrow();
  });
});
