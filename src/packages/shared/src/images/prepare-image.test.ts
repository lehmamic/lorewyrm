import { describe, expect, it, vi } from 'vitest';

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

  it('cuts the chosen square out of the original file and limits its size', async () => {
    const bitmap = { width: 2000, height: 1000, close: vi.fn() };
    const drawImage = vi.fn();
    const canvas = {
      width: 0,
      height: 0,
      getContext: () => ({ drawImage }),
      toBlob: (done: BlobCallback, type: string) => done(new Blob(['x'], { type })),
    };
    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue(bitmap));
    vi.spyOn(document, 'createElement').mockReturnValue(canvas as unknown as HTMLCanvasElement);

    await prepareImage(new File(['x'], 'a.png', { type: 'image/png' }), {
      crop: { x: 1, y: 0.5, zoom: 1 },
      maxEdge: 512,
    });

    expect([canvas.width, canvas.height]).toEqual([512, 512]);
    expect(drawImage).toHaveBeenCalledWith(bitmap, 1000, 0, 1000, 1000, 0, 0, 512, 512);
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('rejects unsupported files', async () => {
    await expect(prepareImage(new File(['x'], 'a.gif', { type: 'image/gif' }))).rejects.toThrow();
  });
});
